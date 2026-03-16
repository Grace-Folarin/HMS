import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../../types/roles';
import { createNotification } from '../notifications/notifications.service';

// ── Entitlements ──────────────────────────────────────────────────────────────

export async function listEntitlements(requestingRole: UserRole, locationId: number) {
  const conditions = ["role NOT IN ('Patient')"];
  const params: (string | number)[] = [];

  if (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') {
    conditions.push('location_id = ?');
    params.push(locationId);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, first_name, last_name, email, role, location_id,
            hmo_entitled, salary_deduction, is_active
     FROM users ${where}
     ORDER BY last_name, first_name`,
    params,
  );
  return rows;
}

export async function updateEntitlements(
  userId: number,
  data: { hmo_entitled?: boolean; salary_deduction?: boolean },
  requestingRole: UserRole,
  locationId: number,
) {
  // Verify user exists and is not a Patient
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, role, location_id FROM users WHERE id = ? LIMIT 1`,
    [userId],
  );
  if (!rows.length) throw ApiError.notFound('User');
  const target = rows[0] as RowDataPacket;
  if (target.role === 'Patient') throw ApiError.badRequest('Cannot set entitlements for a patient account');
  if (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR' && target.location_id !== locationId) {
    throw ApiError.forbidden();
  }

  const fields: string[] = [];
  const params: (number | boolean)[] = [];
  if (data.hmo_entitled !== undefined) { fields.push('hmo_entitled = ?'); params.push(data.hmo_entitled ? 1 : 0); }
  if (data.salary_deduction !== undefined) { fields.push('salary_deduction = ?'); params.push(data.salary_deduction ? 1 : 0); }
  if (!fields.length) throw ApiError.badRequest('Nothing to update');
  params.push(userId);

  await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);

  const [updated] = await pool.execute<RowDataPacket[]>(
    `SELECT id, first_name, last_name, email, role, location_id,
            hmo_entitled, salary_deduction, is_active FROM users WHERE id = ? LIMIT 1`,
    [userId],
  );
  return (updated as RowDataPacket[])[0];
}

// ── Pending waivers ───────────────────────────────────────────────────────────

export async function listPendingWaivers(requestingRole: UserRole, locationId: number) {
  const locFilter     = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? 'AND a.location_id = ?' : '';
  const apptLocFilter = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? 'AND ap.location_id = ?' : '';
  const params        = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? [locationId] : [];

  // Outpatient: appointments with pending bills for entitled staff patients
  const [apptRows] = await pool.execute<RowDataPacket[]>(
    `SELECT 'appointment' AS visit_type,
            ap.id AS visit_id,
            ap.appointment_date AS visit_date,
            ap.status AS visit_status,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
            p.mrn AS patient_mrn,
            CONCAT(u.first_name, ' ', u.last_name) AS staff_name,
            u.role AS staff_role,
            u.hmo_entitled,
            u.salary_deduction,
            SUM(ab.total_amount) AS total_billed,
            COUNT(ab.id) AS bill_count
     FROM appointments ap
     JOIN patients p ON p.id = ap.patient_id
     JOIN users u ON u.id = p.user_id
     JOIN appointment_bills ab ON ab.appointment_id = ap.id
     WHERE (u.hmo_entitled = 1 OR u.salary_deduction = 1)
       AND ab.payment_status = 'Pending'
       ${apptLocFilter}
     GROUP BY ap.id, ap.appointment_date, ap.status,
              p.first_name, p.last_name, p.mrn,
              u.first_name, u.last_name, u.role, u.hmo_entitled, u.salary_deduction
     ORDER BY ap.appointment_date DESC`,
    params,
  );

  // Inpatient: admissions with unpaid bills for entitled staff patients
  const [admRows] = await pool.execute<RowDataPacket[]>(
    `SELECT 'admission' AS visit_type,
            a.id AS visit_id,
            DATE(a.admitted_at) AS visit_date,
            a.status AS visit_status,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
            p.mrn AS patient_mrn,
            CONCAT(u.first_name, ' ', u.last_name) AS staff_name,
            u.role AS staff_role,
            u.hmo_entitled,
            u.salary_deduction,
            b.total_amount AS total_billed,
            1 AS bill_count
     FROM admissions a
     JOIN patients p ON p.id = a.patient_id
     JOIN users u ON u.id = p.user_id
     JOIN billing b ON b.admission_id = a.id
     WHERE (u.hmo_entitled = 1 OR u.salary_deduction = 1)
       AND b.payment_status IN ('Unpaid', 'Partial')
       ${locFilter}
     ORDER BY a.admitted_at DESC`,
    params,
  );

  return [...(apptRows as RowDataPacket[]), ...(admRows as RowDataPacket[])];
}

// ── Waive visit ───────────────────────────────────────────────────────────────

export async function waiveVisitBills(
  type: 'appointment' | 'admission',
  visitId: number,
  reviewedBy: number,
) {
  if (type === 'appointment') {
    const [check] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM appointments WHERE id = ? LIMIT 1',
      [visitId],
    );
    if (!(check as RowDataPacket[]).length) throw ApiError.notFound('Appointment');

    await pool.execute(
      `UPDATE appointment_bills SET payment_status = 'Waived', payment_date = NOW()
       WHERE appointment_id = ? AND payment_status = 'Pending'`,
      [visitId],
    );

    // Notify billing staff
    const [billers] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role IN ('Receptionist','LocationAdmin') AND is_active = 1`,
    );
    for (const u of billers as RowDataPacket[]) {
      await createNotification({
        userId:        u.id as number,
        type:          'hr_waiver',
        title:         'HR Waiver Approved',
        message:       `All bills for appointment #${visitId} have been waived by HR`,
        referenceType: 'appointment',
        referenceId:   visitId,
      });
    }
  } else {
    const [check] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM admissions WHERE id = ? LIMIT 1',
      [visitId],
    );
    if (!(check as RowDataPacket[]).length) throw ApiError.notFound('Admission');

    await pool.execute(
      `UPDATE billing SET payment_status = 'Waived', payment_date = NOW()
       WHERE admission_id = ? AND payment_status IN ('Unpaid', 'Partial')`,
      [visitId],
    );

    const [billers] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role IN ('Receptionist','LocationAdmin') AND is_active = 1`,
    );
    for (const u of billers as RowDataPacket[]) {
      await createNotification({
        userId:        u.id as number,
        type:          'hr_waiver',
        title:         'HR Waiver Approved',
        message:       `All bills for admission #${visitId} have been waived by HR`,
        referenceType: 'admission',
        referenceId:   visitId,
      });
    }
  }

  return { waived: true, type, visitId };
}

// ── Appointment approvals ─────────────────────────────────────────────────────

export async function listPendingAppointmentApprovals(requestingRole: UserRole, locationId: number) {
  const locCond = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? 'AND ap.location_id = ?' : '';
  const params: (string | number)[] = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? [locationId] : [];

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       ap.id,
       ap.appointment_date,
       ap.appointment_time,
       ap.type,
       ap.reason,
       ap.status,
       ap.created_at,
       CONCAT(p.first_name, ' ', p.last_name)   AS patient_name,
       p.mrn,
       p.staff_category,
       CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name,
       CONCAT(cb.first_name, ' ', cb.last_name)   AS created_by_name
     FROM appointments ap
     JOIN patients p   ON p.id   = ap.patient_id
     JOIN users    doc ON doc.id = ap.doctor_id
     JOIN users    cb  ON cb.id  = ap.created_by
     WHERE ap.status = 'Pending HR Approval'
       ${locCond}
     ORDER BY ap.appointment_date ASC, ap.appointment_time ASC`,
    params,
  );
  return rows;
}

export async function approveAppointmentByHR(appointmentId: number, approvedBy: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.id, ap.status, p.user_id AS patient_user_id,
            ap.appointment_date, ap.appointment_time,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name
     FROM appointments ap
     JOIN patients p ON p.id = ap.patient_id
     WHERE ap.id = ? LIMIT 1`,
    [appointmentId],
  );
  if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Appointment');
  const appt = (rows as RowDataPacket[])[0];
  if (appt.status !== 'Pending HR Approval') {
    throw ApiError.unprocessable('Appointment is not awaiting HR approval');
  }

  await pool.execute(
    `UPDATE appointments SET status = 'Scheduled' WHERE id = ?`,
    [appointmentId],
  );

  // Notify patient if they have a portal account
  if (appt.patient_user_id) {
    await createNotification({
      userId:        appt.patient_user_id as number,
      type:          'appointment_confirmed',
      title:         'Appointment Approved by HR',
      message:       `Your appointment on ${appt.appointment_date} at ${String(appt.appointment_time).slice(0, 5)} has been approved by HR and is now scheduled.`,
      referenceType: 'appointment',
      referenceId:   appointmentId,
    });
  }

  return { approved: true, appointmentId };
}

export async function rejectAppointmentByHR(
  appointmentId: number,
  rejectedBy: number,
  reason: string,
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.id, ap.status, p.user_id AS patient_user_id,
            ap.appointment_date, ap.appointment_time
     FROM appointments ap
     JOIN patients p ON p.id = ap.patient_id
     WHERE ap.id = ? LIMIT 1`,
    [appointmentId],
  );
  if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Appointment');
  const appt = (rows as RowDataPacket[])[0];
  if (appt.status !== 'Pending HR Approval') {
    throw ApiError.unprocessable('Appointment is not awaiting HR approval');
  }

  await pool.execute(
    `UPDATE appointments SET status = 'Cancelled', cancellation_reason = ? WHERE id = ?`,
    [reason, appointmentId],
  );

  if (appt.patient_user_id) {
    await createNotification({
      userId:        appt.patient_user_id as number,
      type:          'appointment_cancelled',
      title:         'Appointment Rejected by HR',
      message:       `Your appointment on ${appt.appointment_date} at ${String(appt.appointment_time).slice(0, 5)} was rejected by HR. Reason: ${reason}`,
      referenceType: 'appointment',
      referenceId:   appointmentId,
    });
  }

  return { rejected: true, appointmentId };
}

// ── Company staff (patients who are company employees) ────────────────────────

const VALID_STAFF_CATEGORIES = [
  'Casual Staff', 'Permanent Staff', 'Officer', 'Supervisor',
  'Manager', 'Senior Manager', 'Executive Director', 'Director', 'Group Head',
] as const;

export async function listCompanyStaff(requestingRole: UserRole, locationId: number) {
  const locCond = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? 'WHERE p.location_id = ?' : '';
  const params: (string | number)[] = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? [locationId] : [];

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT p.id, p.mrn, p.first_name, p.last_name, p.staff_category,
            p.gender, p.phone, p.location_id,
            DATE(p.created_at) AS registered_date,
            l.name AS location_name
     FROM patients p
     JOIN locations l ON l.id = p.location_id
     ${locCond}
     ORDER BY p.staff_category IS NULL ASC, p.staff_category ASC, p.last_name ASC`,
    params,
  );
  return rows;
}

export async function updateCompanyStaffCategory(
  patientId: number,
  staffCategory: string | null,
  requestingRole: UserRole,
  locationId: number,
) {
  if (staffCategory !== null && !(VALID_STAFF_CATEGORIES as readonly string[]).includes(staffCategory)) {
    throw ApiError.badRequest(`Invalid staff category: ${staffCategory}`);
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, location_id FROM patients WHERE id = ? LIMIT 1`,
    [patientId],
  );
  if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Patient');
  const patient = (rows as RowDataPacket[])[0];

  if (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR' && patient.location_id !== locationId) {
    throw ApiError.forbidden();
  }

  await pool.execute(
    `UPDATE patients SET staff_category = ? WHERE id = ?`,
    [staffCategory, patientId],
  );

  const [updated] = await pool.execute<RowDataPacket[]>(
    `SELECT p.id, p.mrn, p.first_name, p.last_name, p.staff_category,
            p.gender, p.phone, p.location_id
     FROM patients p WHERE p.id = ? LIMIT 1`,
    [patientId],
  );
  return (updated as RowDataPacket[])[0];
}

// ── HR Payment Approvals (HMO and Salary Deduction) ───────────────────────────

export async function listPendingPaymentApprovals(requestingRole: UserRole, locationId: number) {
  const locCond     = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? 'AND ab.location_id = ?' : '';
  const admLocCond  = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? 'AND b.location_id = ?' : '';
  const params      = (requestingRole !== 'SuperAdmin' && requestingRole !== 'HR') ? [locationId] : [];

  // Appointment bills pending HMO or Salary Deduction approval
  const [apptRows] = await pool.execute<RowDataPacket[]>(
    `SELECT 'appointment_bill' AS bill_source,
            ab.id, ab.bill_number, ab.payment_method, ab.payment_status,
            ab.total_amount, ab.created_at,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
            ap.appointment_date, ap.appointment_time,
            CONCAT(gen.first_name, ' ', gen.last_name) AS generated_by_name,
            NULL AS invoice_number
     FROM appointment_bills ab
     JOIN patients     p   ON p.id  = ab.patient_id
     JOIN appointments ap  ON ap.id = ab.appointment_id
     JOIN users        gen ON gen.id = ab.generated_by
     WHERE ab.payment_status IN ('Pending HMO', 'Pending Salary Deduction')
       ${locCond}
     ORDER BY ab.created_at ASC`,
    params,
  );

  // Admission invoices pending HMO or Salary Deduction approval
  const [admRows] = await pool.execute<RowDataPacket[]>(
    `SELECT 'billing' AS bill_source,
            b.id, b.invoice_number AS bill_number, b.payment_method, b.payment_status,
            b.total_amount, b.created_at,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
            NULL AS appointment_date, NULL AS appointment_time,
            CONCAT(gen.first_name, ' ', gen.last_name) AS generated_by_name,
            b.invoice_number
     FROM billing b
     JOIN patients p   ON p.id  = b.patient_id
     JOIN users    gen ON gen.id = b.generated_by
     WHERE b.payment_status IN ('Pending HMO', 'Pending Salary Deduction')
       ${admLocCond}
     ORDER BY b.created_at ASC`,
    params,
  );

  return [...(apptRows as RowDataPacket[]), ...(admRows as RowDataPacket[])];
}

export async function approveHRPayment(
  source: 'appointment_bill' | 'billing',
  billId: number,
  approvedBy: number,
) {
  if (source === 'appointment_bill') {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT ab.id, ab.payment_status, ab.payment_method, ab.total_amount,
              ab.bill_number, p.user_id AS patient_user_id
       FROM appointment_bills ab
       JOIN patients p ON p.id = ab.patient_id
       WHERE ab.id = ? LIMIT 1`,
      [billId],
    );
    if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Appointment bill');
    const bill = (rows as RowDataPacket[])[0];
    if (!['Pending HMO', 'Pending Salary Deduction'].includes(bill.payment_status)) {
      throw ApiError.unprocessable('Bill is not awaiting HR payment approval');
    }

    await pool.execute(
      `UPDATE appointment_bills
       SET payment_status = 'Paid', amount_paid = total_amount, payment_date = NOW()
       WHERE id = ?`,
      [billId],
    );

    if (bill.patient_user_id) {
      await createNotification({
        userId:        bill.patient_user_id as number,
        type:          'payment_confirmed',
        title:         `${bill.payment_method} Payment Approved`,
        message:       `Your ${bill.payment_method} payment for bill ${bill.bill_number} (₦${Number(bill.total_amount).toLocaleString()}) has been approved by HR and cleared.`,
        referenceType: 'appointment_bill',
        referenceId:   billId,
      });
    }
  } else {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT b.id, b.payment_status, b.payment_method, b.total_amount,
              b.invoice_number, p.user_id AS patient_user_id
       FROM billing b
       JOIN patients p ON p.id = b.patient_id
       WHERE b.id = ? LIMIT 1`,
      [billId],
    );
    if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Invoice');
    const inv = (rows as RowDataPacket[])[0];
    if (!['Pending HMO', 'Pending Salary Deduction'].includes(inv.payment_status)) {
      throw ApiError.unprocessable('Invoice is not awaiting HR payment approval');
    }

    await pool.execute(
      `UPDATE billing
       SET payment_status = 'Paid', amount_paid = total_amount, payment_date = NOW()
       WHERE id = ?`,
      [billId],
    );

    if (inv.patient_user_id) {
      await createNotification({
        userId:        inv.patient_user_id as number,
        type:          'payment_confirmed',
        title:         `${inv.payment_method} Payment Approved`,
        message:       `Your ${inv.payment_method} payment for invoice ${inv.invoice_number} (₦${Number(inv.total_amount).toLocaleString()}) has been approved by HR and cleared.`,
        referenceType: 'billing',
        referenceId:   billId,
      });
    }
  }

  return { approved: true, source, billId };
}

export async function rejectHRPayment(
  source: 'appointment_bill' | 'billing',
  billId: number,
  rejectedBy: number,
  reason: string,
) {
  if (source === 'appointment_bill') {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT ab.id, ab.payment_status, ab.bill_number, p.user_id AS patient_user_id
       FROM appointment_bills ab
       JOIN patients p ON p.id = ab.patient_id
       WHERE ab.id = ? LIMIT 1`,
      [billId],
    );
    if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Appointment bill');
    const bill = (rows as RowDataPacket[])[0];
    if (!['Pending HMO', 'Pending Salary Deduction'].includes(bill.payment_status)) {
      throw ApiError.unprocessable('Bill is not awaiting HR payment approval');
    }

    // Reset to Pending — billing staff must collect payment via another method
    await pool.execute(
      `UPDATE appointment_bills
       SET payment_status = 'Pending', payment_method = NULL, notes = CONCAT(COALESCE(notes,''), ' | HR Rejected: ', ?)
       WHERE id = ?`,
      [reason, billId],
    );

    if (bill.patient_user_id) {
      await createNotification({
        userId:        bill.patient_user_id as number,
        type:          'payment_rejected',
        title:         'Payment Method Rejected by HR',
        message:       `Your payment method for bill ${bill.bill_number} was rejected by HR. Reason: ${reason}. Please contact billing to arrange an alternative payment.`,
        referenceType: 'appointment_bill',
        referenceId:   billId,
      });
    }
  } else {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT b.id, b.payment_status, b.invoice_number, p.user_id AS patient_user_id
       FROM billing b
       JOIN patients p ON p.id = b.patient_id
       WHERE b.id = ? LIMIT 1`,
      [billId],
    );
    if (!(rows as RowDataPacket[]).length) throw ApiError.notFound('Invoice');
    const inv = (rows as RowDataPacket[])[0];
    if (!['Pending HMO', 'Pending Salary Deduction'].includes(inv.payment_status)) {
      throw ApiError.unprocessable('Invoice is not awaiting HR payment approval');
    }

    // Reset to Unpaid
    await pool.execute(
      `UPDATE billing
       SET payment_status = 'Unpaid', payment_method = NULL, notes = CONCAT(COALESCE(notes,''), ' | HR Rejected: ', ?)
       WHERE id = ?`,
      [reason, billId],
    );

    if (inv.patient_user_id) {
      await createNotification({
        userId:        inv.patient_user_id as number,
        type:          'payment_rejected',
        title:         'Payment Method Rejected by HR',
        message:       `Your payment method for invoice ${inv.invoice_number} was rejected by HR. Reason: ${reason}. Please contact billing to arrange an alternative payment.`,
        referenceType: 'billing',
        referenceId:   billId,
      });
    }
  }

  return { rejected: true, source, billId };
}
