import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { CreatePrescriptionDto } from './prescriptions.validation';
import { createAppointmentBill } from '../billing/billing.service';
import { createNotification } from '../notifications/notifications.service';

const RX_SELECT = `
  SELECT rx.*,
         m.name AS medication_name, m.dosage_form, m.strength, m.unit_price,
         CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
         CONCAT(ph.first_name, ' ', ph.last_name) AS dispensed_by_name
  FROM prescriptions rx
  JOIN medications m ON m.id = rx.medication_id
  JOIN users doc ON doc.id = rx.doctor_id
  JOIN patients p ON p.id = rx.patient_id
  LEFT JOIN users ph ON ph.id = rx.dispensed_by
`;

export async function createPrescription(dto: CreatePrescriptionDto, doctorId: number) {
  let patientId: number;
  let locationId: number;

  if (dto.appointment_id) {
    // Outpatient flow: derive patient and location from the appointment
    const [apptRows] = await pool.execute<RowDataPacket[]>(
      'SELECT patient_id, location_id FROM appointments WHERE id = ? LIMIT 1',
      [dto.appointment_id],
    );
    if (!apptRows.length) throw ApiError.notFound('Appointment');
    patientId  = (apptRows[0] as RowDataPacket).patient_id  as number;
    locationId = (apptRows[0] as RowDataPacket).location_id as number;
  } else {
    // Inpatient flow: derive patient and location from the admission
    const [admRows] = await pool.execute<RowDataPacket[]>(
      'SELECT patient_id, location_id FROM admissions WHERE id = ? LIMIT 1',
      [dto.admission_id],
    );
    if (!admRows.length) throw ApiError.notFound('Admission');
    patientId  = (admRows[0] as RowDataPacket).patient_id  as number;
    locationId = (admRows[0] as RowDataPacket).location_id as number;
  }

  // Fetch medication name and unit price for the bill description
  const [medRows] = await pool.execute<RowDataPacket[]>(
    'SELECT name, unit_price FROM medications WHERE id = ? LIMIT 1',
    [dto.medication_id],
  );
  if (!medRows.length) throw ApiError.notFound('Medication');
  const med = medRows[0] as RowDataPacket;

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO prescriptions
       (admission_id, appointment_id, patient_id, doctor_id, medication_id, diagnosis_id,
        dosage, frequency, duration, route, instructions, special_notes, quantity)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.admission_id    || null,
      dto.appointment_id  || null,
      patientId,
      doctorId,
      dto.medication_id,
      dto.diagnosis_id || null,
      dto.dosage,
      dto.frequency,
      dto.duration,
      dto.route,
      dto.instructions || null,
      dto.special_notes || null,
      dto.quantity,
    ],
  );

  const rx = await getPrescriptionById(result.insertId);

  // Auto-generate appointment bill for outpatient prescriptions
  if (dto.appointment_id) {
    const unitAmount = parseFloat(String(med.unit_price)) || 0;
    const quantity   = dto.quantity;
    await createAppointmentBill(
      {
        appointment_id: dto.appointment_id,
        patient_id:     patientId,
        location_id:    locationId,
        bill_type:      'Prescription',
        reference_id:   result.insertId,
        description:    `${med.name} × ${quantity} (${dto.dosage}, ${dto.frequency})`,
        unit_amount:    unitAmount,
        quantity,
        total_amount:   unitAmount * quantity,
      },
      doctorId,
    );

    // Notify all Pharmacists at the location
    const [pharmacists] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role = 'Pharmacist' AND location_id = ? AND is_active = 1`,
      [locationId],
    );
    for (const ph of pharmacists) {
      await createNotification({
        userId:        ph.id as number,
        type:          'prescription_created',
        title:         'New Prescription to Dispense',
        message:       `New prescription for ${rx.patient_name}: ${med.name} × ${quantity}`,
        referenceType: 'prescription',
        referenceId:   result.insertId,
      });
    }
  }

  return rx;
}

export async function getPrescriptionsByAdmission(
  admissionId: number,
  requestingRole: UserRole,
  locationId: number,
) {
  const [admRows] = await pool.execute<RowDataPacket[]>(
    'SELECT location_id FROM admissions WHERE id = ? LIMIT 1',
    [admissionId],
  );
  if (!admRows.length) throw ApiError.notFound('Admission');
  if (requestingRole !== 'SuperAdmin' && admRows[0].location_id !== locationId) {
    throw ApiError.forbidden();
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${RX_SELECT} WHERE rx.admission_id = ? ORDER BY rx.created_at DESC`,
    [admissionId],
  );
  return rows;
}

export async function getPrescriptionsByAppointment(
  apptId: number,
  requestingRole: UserRole,
  locationId: number,
  userId?: number,
) {
  // Verify appointment access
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
    `${RX_SELECT} WHERE rx.appointment_id = ? ORDER BY rx.created_at DESC`,
    [apptId],
  );
  return rows;
}

export async function getPrescriptionById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${RX_SELECT} WHERE rx.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Prescription');
  return rows[0];
}

export async function getPendingPrescriptions(
  locationId: number,
  requestingRole: UserRole,
  query: { page?: string; limit?: string } = {},
) {
  const { page, limit, limitSql } = getPaginationParams(query);

  const locFilter = requestingRole !== 'SuperAdmin'
    ? '(rx.admission_id IS NOT NULL AND a.location_id = ?) OR (rx.appointment_id IS NOT NULL AND ap.location_id = ?)'
    : '1=1';
  const params: (number | string)[] = requestingRole !== 'SuperAdmin' ? [locationId, locationId] : [];

  const baseFrom = `
    FROM prescriptions rx
    JOIN medications m ON m.id = rx.medication_id
    JOIN users doc ON doc.id = rx.doctor_id
    JOIN patients p ON p.id = rx.patient_id
    LEFT JOIN users ph ON ph.id = rx.dispensed_by
    LEFT JOIN admissions a ON a.id = rx.admission_id
    LEFT JOIN appointments ap ON ap.id = rx.appointment_id
    WHERE rx.status = 'Pending' AND (${locFilter})
  `;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total ${baseFrom}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT rx.*,
            m.name AS medication_name, m.dosage_form, m.strength, m.unit_price,
            CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
            CONCAT(ph.first_name, ' ', ph.last_name) AS dispensed_by_name
     ${baseFrom}
     ORDER BY rx.created_at ASC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function dispensePrescription(id: number, pharmacistId: number) {
  const rx = await getPrescriptionById(id);
  if (rx.status !== 'Pending') throw ApiError.unprocessable('Prescription is not pending');
  await pool.execute(
    `UPDATE prescriptions SET status = 'Dispensed', dispensed_by = ?, dispensed_at = NOW() WHERE id = ?`,
    [pharmacistId, id],
  );

  // Decrement medication stock
  await pool.execute(
    'UPDATE medications SET stock_qty = GREATEST(0, stock_qty - ?) WHERE id = ?',
    [rx.quantity, rx.medication_id],
  );

  // Low stock alert when stock_qty drops to 10 or below
  const [medRows] = await pool.execute<RowDataPacket[]>(
    'SELECT name, stock_qty FROM medications WHERE id = ? LIMIT 1',
    [rx.medication_id],
  );
  const med = medRows[0] as RowDataPacket;
  if (Number(med.stock_qty) <= 10) {
    const [targets] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users
       WHERE role IN ('SuperAdmin','LocationAdmin','HR','Audit','Pharmacist')
         AND is_active = 1`,
    );
    for (const u of targets as RowDataPacket[]) {
      await createNotification({
        userId:        u.id as number,
        type:          'low_stock',
        title:         'Low Stock Alert',
        message:       `${med.name} is low on stock (${med.stock_qty} unit${Number(med.stock_qty) === 1 ? '' : 's'} remaining)`,
        referenceType: 'medication',
        referenceId:   rx.medication_id as number,
      });
    }
  }

  return getPrescriptionById(id);
}

export async function cancelPrescription(id: number, doctorId: number) {
  const rx = await getPrescriptionById(id);
  if (rx.doctor_id !== doctorId) throw ApiError.forbidden("Cannot cancel another doctor's prescription");
  if (rx.status !== 'Pending') throw ApiError.unprocessable('Can only cancel pending prescriptions');
  await pool.execute(`UPDATE prescriptions SET status = 'Cancelled' WHERE id = ?`, [id]);
  return getPrescriptionById(id);
}
