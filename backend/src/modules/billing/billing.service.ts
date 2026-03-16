import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { generateInvoiceNumber, generateBillNumber } from '../../utils/generators';
import { CreateInvoiceDto, RecordPaymentDto } from './billing.validation';
import { createNotification } from '../notifications/notifications.service';

const INV_SELECT = `
  SELECT b.*,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
         CONCAT(u.first_name, ' ', u.last_name) AS generated_by_name,
         l.name AS location_name
  FROM billing b
  JOIN patients p ON p.id = b.patient_id
  JOIN users u ON u.id = b.generated_by
  JOIN locations l ON l.id = b.location_id
`;

export async function createInvoice(dto: CreateInvoiceDto, generatedBy: number, locationId: number) {
  // Get patient_id from admission
  const [admRows] = await pool.execute<RowDataPacket[]>(
    'SELECT patient_id FROM admissions WHERE id = ? LIMIT 1',
    [dto.admissionId],
  );
  if (!admRows.length) throw ApiError.notFound('Admission');
  const patientId = admRows[0].patient_id as number;

  const totalAmount = dto.subtotal - dto.discountAmount + dto.taxAmount;
  const invoiceNumber = await generateInvoiceNumber();

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO billing
       (invoice_number, admission_id, patient_id, location_id, generated_by,
        subtotal, discount_amount, tax_amount, total_amount, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      invoiceNumber,
      dto.admissionId,
      patientId,
      locationId,
      generatedBy,
      dto.subtotal,
      dto.discountAmount,
      dto.taxAmount,
      totalAmount,
      dto.notes || null,
    ],
  );
  return getInvoiceById(result.insertId);
}

export async function getInvoiceById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${INV_SELECT} WHERE b.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Invoice');
  return rows[0];
}

export async function getInvoiceByAdmission(admissionId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${INV_SELECT} WHERE b.admission_id = ? ORDER BY b.created_at DESC`,
    [admissionId],
  );
  return rows;
}

export async function listInvoices(
  query: { page?: string; limit?: string; status?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, offset: _offset, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (requestingRole !== 'SuperAdmin') {
    conditions.push('b.location_id = ?');
    params.push(locationId);
  }
  if (query.status) {
    conditions.push('b.payment_status = ?');
    params.push(query.status);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM billing b ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${INV_SELECT} ${where} ORDER BY b.created_at DESC ${limitSql}`,
    params,
  );
  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function recordPayment(id: number, dto: RecordPaymentDto) {
  const inv = await getInvoiceById(id);
  if (['Paid', 'Pending HMO', 'Pending Salary Deduction'].includes(inv.payment_status)) {
    throw ApiError.badRequest(
      inv.payment_status === 'Paid'
        ? 'Invoice already fully paid'
        : `Invoice is already pending HR approval for ${inv.payment_method}`,
    );
  }

  // HMO and Salary Deduction must be approved by HR before they are cleared
  if (dto.paymentMethod === 'HMO' || dto.paymentMethod === 'Salary Deduction') {
    const pendingStatus = dto.paymentMethod === 'HMO' ? 'Pending HMO' : 'Pending Salary Deduction';
    await pool.execute(
      `UPDATE billing
       SET payment_method = ?, payment_status = ?, insurance_claim_no = ?
       WHERE id = ?`,
      [dto.paymentMethod, pendingStatus, dto.insuranceClaimNo || null, id],
    );
    // Notify HR so they can review and approve
    const [hrUsers] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role IN ('HR', 'LocationAdmin') AND is_active = 1`,
    );
    for (const u of hrUsers as RowDataPacket[]) {
      await createNotification({
        userId:        u.id as number,
        type:          'hr_payment_approval',
        title:         `${dto.paymentMethod} Payment — Awaiting HR Approval`,
        message:       `Invoice ${inv.invoice_number} for ₦${Number(inv.total_amount).toLocaleString()} requires HR approval for ${dto.paymentMethod} payment.`,
        referenceType: 'billing',
        referenceId:   id,
      });
    }
    return getInvoiceById(id);
  }

  const newAmountPaid = parseFloat(inv.amount_paid) + dto.amountPaid;
  const newStatus = newAmountPaid >= parseFloat(inv.total_amount) ? 'Paid' : 'Partial';

  await pool.execute(
    `UPDATE billing
     SET amount_paid = ?, payment_status = ?, payment_method = ?,
         payment_date = NOW(), insurance_claim_no = ?
     WHERE id = ?`,
    [
      newAmountPaid,
      newStatus,
      dto.paymentMethod,
      dto.insuranceClaimNo || null,
      id,
    ],
  );
  return getInvoiceById(id);
}

// ─── Appointment Bills ────────────────────────────────────────────────────────

const AB_SELECT = `
  SELECT ab.*,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
         CONCAT(u.first_name, ' ', u.last_name)  AS generated_by_name,
         ap.appointment_date, ap.appointment_time,
         CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name
  FROM appointment_bills ab
  JOIN patients p ON p.id = ab.patient_id
  JOIN users u    ON u.id = ab.generated_by
  JOIN appointments ap ON ap.id = ab.appointment_id
  JOIN users doc  ON doc.id = ap.doctor_id
`;

export interface CreateAppointmentBillDto {
  appointment_id: number;
  patient_id:     number;
  location_id:    number;
  bill_type:      'Prescription' | 'Lab' | 'Consultation' | 'Other';
  reference_id?:  number;
  description:    string;
  unit_amount:    number;
  quantity:       number;
  total_amount:   number;
  notes?:         string;
}

export async function createAppointmentBill(
  dto: CreateAppointmentBillDto,
  generatedBy: number,
): Promise<RowDataPacket> {
  const billNumber = await generateBillNumber();

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO appointment_bills
       (bill_number, appointment_id, patient_id, location_id, generated_by,
        bill_type, reference_id, description, unit_amount, quantity, total_amount, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      billNumber,
      dto.appointment_id,
      dto.patient_id,
      dto.location_id,
      generatedBy,
      dto.bill_type,
      dto.reference_id  ?? null,
      dto.description,
      dto.unit_amount,
      dto.quantity,
      dto.total_amount,
      dto.notes ?? null,
    ],
  );

  const bill = await getAppointmentBillById(result.insertId);

  // Notify Receptionists at the location
  const [receptionists] = await pool.execute<RowDataPacket[]>(
    `SELECT id FROM users WHERE role = 'Receptionist' AND location_id = ? AND is_active = 1`,
    [dto.location_id],
  );
  for (const rec of receptionists) {
    await createNotification({
      userId:        rec.id as number,
      type:          'bill_created',
      title:         'New Appointment Bill',
      message:       `New bill: ${dto.description} — ₦${dto.total_amount.toFixed(2)}`,
      referenceType: 'appointment',
      referenceId:   dto.appointment_id,
    });
  }

  return bill;
}

export async function getAppointmentBillById(id: number): Promise<RowDataPacket> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${AB_SELECT} WHERE ab.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Appointment bill');
  return rows[0];
}

export async function listAppointmentBillsByAppt(
  apptId: number,
  requestingRole: UserRole,
  locationId: number,
  userId?: number,
): Promise<RowDataPacket[]> {
  // Access check: load the appointment
  const [apptRows] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.location_id, p.user_id AS patient_user_id
     FROM appointments ap JOIN patients p ON p.id = ap.patient_id
     WHERE ap.id = ? LIMIT 1`,
    [apptId],
  );
  if (!apptRows.length) throw ApiError.notFound('Appointment');
  const appt = apptRows[0] as RowDataPacket;

  if (requestingRole === 'Patient') {
    if (appt.patient_user_id !== userId) throw ApiError.forbidden();
  } else if (requestingRole !== 'SuperAdmin' && appt.location_id !== locationId) {
    throw ApiError.forbidden();
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${AB_SELECT} WHERE ab.appointment_id = ? ORDER BY ab.created_at ASC`,
    [apptId],
  );
  return rows;
}

export async function listAllAppointmentBills(
  query: { page?: string; limit?: string; status?: string; patient_id?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, limitSql } = getPaginationParams(query);
  const params: (string | number | null)[] = [];
  const conditions: string[] = [];

  if (requestingRole !== 'SuperAdmin') {
    conditions.push('ab.location_id = ?');
    params.push(locationId);
  }
  if (query.status) {
    conditions.push('ab.payment_status = ?');
    params.push(query.status);
  }
  if (query.patient_id) {
    conditions.push('ab.patient_id = ?');
    params.push(Number(query.patient_id));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM appointment_bills ab ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${AB_SELECT} ${where} ORDER BY ab.created_at DESC ${limitSql}`,
    params,
  );
  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function listMyAppointmentBills(
  userId: number,
  query: { page?: string; limit?: string; status?: string },
) {
  const { page, limit, limitSql } = getPaginationParams(query);
  const params: (string | number | null)[] = [];
  const conditions: string[] = [];

  // Find patient record linked to this user
  const [patRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
    [userId],
  );
  if (!patRows.length) return { rows: [], meta: buildPaginationMeta(0, page, limit) };
  const patientId = patRows[0].id as number;

  conditions.push('ab.patient_id = ?');
  params.push(patientId);

  if (query.status) {
    conditions.push('ab.payment_status = ?');
    params.push(query.status);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM appointment_bills ab ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${AB_SELECT} ${where} ORDER BY ab.created_at DESC ${limitSql}`,
    params,
  );
  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function recordAppointmentBillPayment(
  id: number,
  dto: { amount_paid: number; payment_method: string; notes?: string },
  requestingRole: UserRole,
  locationId: number,
): Promise<RowDataPacket> {
  const bill = await getAppointmentBillById(id);

  if (requestingRole !== 'SuperAdmin' && bill.location_id !== locationId) {
    throw ApiError.forbidden();
  }
  if (['Paid', 'Pending HMO', 'Pending Salary Deduction'].includes(bill.payment_status)) {
    throw ApiError.badRequest(
      bill.payment_status === 'Paid'
        ? 'Bill already fully paid'
        : `Bill is already pending HR approval for ${bill.payment_method}`,
    );
  }

  // HMO and Salary Deduction must be approved by HR before they are cleared
  if (dto.payment_method === 'HMO' || dto.payment_method === 'Salary Deduction') {
    const pendingStatus = dto.payment_method === 'HMO' ? 'Pending HMO' : 'Pending Salary Deduction';
    await pool.execute(
      `UPDATE appointment_bills
       SET payment_method = ?, payment_status = ?, notes = COALESCE(?, notes)
       WHERE id = ?`,
      [dto.payment_method, pendingStatus, dto.notes ?? null, id],
    );
    // Notify HR
    const [hrUsers] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role IN ('HR', 'LocationAdmin') AND is_active = 1`,
    );
    for (const u of hrUsers as RowDataPacket[]) {
      await createNotification({
        userId:        u.id as number,
        type:          'hr_payment_approval',
        title:         `${dto.payment_method} Payment — Awaiting HR Approval`,
        message:       `Appointment bill ${bill.bill_number} for ₦${Number(bill.total_amount).toLocaleString()} requires HR approval for ${dto.payment_method} payment.`,
        referenceType: 'appointment_bill',
        referenceId:   id,
      });
    }
    return getAppointmentBillById(id);
  }

  const newAmountPaid = parseFloat(bill.amount_paid) + dto.amount_paid;
  const newStatus = newAmountPaid >= parseFloat(bill.total_amount) ? 'Paid' : 'Partial';

  await pool.execute(
    `UPDATE appointment_bills
     SET amount_paid = ?, payment_status = ?, payment_method = ?, payment_date = NOW(), notes = COALESCE(?, notes)
     WHERE id = ?`,
    [newAmountPaid, newStatus, dto.payment_method, dto.notes ?? null, id],
  );
  return getAppointmentBillById(id);
}
