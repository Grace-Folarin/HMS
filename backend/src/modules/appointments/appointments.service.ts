import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { createNotification } from '../notifications/notifications.service';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  CancelAppointmentDto,
  RescheduleAppointmentDto,
  TransferAppointmentDto,
  AppointmentVitalsDto,
  AppointmentFindingsDto,
} from './appointments.validation';

const APPT_SELECT = `
  SELECT ap.*,
         CONCAT(p.first_name,   ' ', p.last_name)   AS patient_name,  p.mrn, p.phone AS patient_phone, p.user_id AS patient_user_id,
         CONCAT(doc.first_name, ' ', doc.last_name)  AS doctor_name,
         CONCAT(cb.first_name,  ' ', cb.last_name)   AS created_by_name,
         td.first_name AS transferred_doctor_first, td.last_name AS transferred_doctor_last,
         CASE WHEN av.id IS NOT NULL THEN 1 ELSE 0 END AS has_vitals
  FROM appointments ap
  JOIN patients p    ON p.id   = ap.patient_id
  JOIN users doc     ON doc.id = ap.doctor_id
  JOIN users cb      ON cb.id  = ap.created_by
  LEFT JOIN users td ON td.id  = ap.transferred_to_doctor_id
  LEFT JOIN appointment_vitals av ON av.appointment_id = ap.id
`;

export async function listAppointments(
  query: {
    page?: string; limit?: string; status?: string;
    date?: string; doctor_id?: string; patient_id?: string; case_id?: string;
  },
  requestingRole: UserRole,
  locationId: number,
  userId?: number,
) {
  const { page, limit, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (requestingRole === 'Patient') {
    // Patients only see their own appointments
    conditions.push('p.user_id = ?');
    params.push(userId!);
  } else {
    if (requestingRole !== 'SuperAdmin') {
      conditions.push('ap.location_id = ?');
      params.push(locationId);
    }
    // Doctors only see their own appointments — and only those that have passed HR approval
    if (requestingRole === 'Doctor') {
      conditions.push('ap.doctor_id = ?');
      params.push(userId!);
      conditions.push("ap.status != 'Pending HR Approval'");
    }
    if (query.status) {
      conditions.push('ap.status = ?');
      params.push(query.status);
    }
    if (query.date) {
      conditions.push('ap.appointment_date = ?');
      params.push(query.date);
    }
    if (query.doctor_id) {
      conditions.push('ap.doctor_id = ?');
      params.push(Number(query.doctor_id));
    }
    if (query.patient_id) {
      conditions.push('ap.patient_id = ?');
      params.push(Number(query.patient_id));
    }
    if (query.case_id) {
      conditions.push('ap.case_id = ?');
      params.push(Number(query.case_id));
    }
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // Patient-role conditions reference the `p` alias (from the patients JOIN).
  // The count query needs the same JOIN so `p.user_id` resolves correctly.
  const countFrom = requestingRole === 'Patient'
    ? 'FROM appointments ap JOIN patients p ON p.id = ap.patient_id'
    : 'FROM appointments ap';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total ${countFrom} ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${APPT_SELECT} ${where} ORDER BY ap.appointment_date ASC, ap.appointment_time ASC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getAppointmentById(
  id: number,
  requestingRole: UserRole,
  locationId: number,
  userId?: number,
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${APPT_SELECT} WHERE ap.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Appointment');
  const appt = rows[0];
  if (requestingRole === 'Patient') {
    // Patient can only view their own appointments
    if (appt.patient_user_id !== userId) throw ApiError.forbidden();
  } else if (requestingRole !== 'SuperAdmin' && appt.location_id !== locationId) {
    throw ApiError.forbidden();
  } else if (requestingRole === 'Doctor' && userId !== undefined && Number(appt.doctor_id) !== Number(userId)) {
    throw ApiError.forbidden();
  }
  // Doctors cannot access appointments that are still awaiting HR approval
  if (requestingRole === 'Doctor' && appt.status === 'Pending HR Approval') {
    throw ApiError.notFound('Appointment');
  }
  return appt;
}

export async function createAppointment(
  dto: CreateAppointmentDto,
  createdBy: number,
  locationId: number,
  requestingRole: UserRole,
) {
  let patientId = dto.patient_id;
  let source    = dto.source ?? 'Receptionist';

  if (requestingRole === 'Patient') {
    // Auto-resolve the patient record from the logged-in user
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
      [createdBy],
    );
    if (!patRows.length) throw ApiError.badRequest('No patient record is linked to your account');
    patientId = (patRows[0] as RowDataPacket).id as number;
    source    = 'Patient';
  }

  if (!patientId) throw ApiError.unprocessable('patient_id is required');

  // Determine if this patient needs HR approval before seeing a doctor
  const HR_APPROVAL_CATEGORIES = ['Casual Staff', 'Permanent Staff', 'Officer', 'Supervisor'];
  const [patCatRows] = await pool.execute<RowDataPacket[]>(
    'SELECT staff_category FROM patients WHERE id = ? LIMIT 1',
    [patientId],
  );
  const staffCategory = (patCatRows[0] as RowDataPacket)?.staff_category as string | null;
  const initialStatus = staffCategory && HR_APPROVAL_CATEGORIES.includes(staffCategory)
    ? 'Pending HR Approval'
    : 'Scheduled';

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO appointments
       (patient_id, doctor_id, location_id, created_by, source, status,
        appointment_date, appointment_time, duration_minutes, type, reason, notes, case_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      patientId,
      dto.doctor_id,
      locationId,
      createdBy,
      source,
      initialStatus,
      dto.appointment_date,
      dto.appointment_time,
      dto.duration_minutes,
      dto.type,
      dto.reason || null,
      dto.notes  || null,
      dto.case_id || null,
    ],
  );
  return getAppointmentById(result.insertId, 'SuperAdmin', 0);
}

export async function updateAppointment(
  id: number,
  dto: UpdateAppointmentDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const appt = await getAppointmentById(id, requestingRole, locationId);
  if (appt.status === 'Pending HR Approval') {
    throw ApiError.unprocessable('This appointment is awaiting HR approval and cannot be modified');
  }
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];

  if (dto.status           !== undefined) { fields.push('status = ?');           params.push(dto.status); }
  if (dto.appointment_date !== undefined) { fields.push('appointment_date = ?'); params.push(dto.appointment_date); }
  if (dto.appointment_time !== undefined) { fields.push('appointment_time = ?'); params.push(dto.appointment_time); }
  if (dto.duration_minutes !== undefined) { fields.push('duration_minutes = ?'); params.push(dto.duration_minutes); }
  if (dto.notes            !== undefined) { fields.push('notes = ?');            params.push(dto.notes); }
  if (dto.case_id          !== undefined) { fields.push('case_id = ?');          params.push(dto.case_id); }

  if (!fields.length) throw ApiError.unprocessable('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE appointments SET ${fields.join(', ')} WHERE id = ?`, params);
  return getAppointmentById(id, 'SuperAdmin', 0);
}

// ─── Cancel ───────────────────────────────────────────────────────────────────

export async function cancelAppointment(
  id: number,
  dto: CancelAppointmentDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const appt = await getAppointmentById(id, requestingRole, locationId);

  if (['Completed', 'Cancelled', 'No Show', 'Pending HR Approval'].includes(appt.status)) {
    throw ApiError.unprocessable(`Cannot cancel an appointment with status "${appt.status}"`);
  }

  await pool.execute(
    `UPDATE appointments SET status = 'Cancelled', cancellation_reason = ? WHERE id = ?`,
    [dto.cancellation_reason, id],
  );

  // Notify the patient if they have a user account
  if (appt.patient_user_id) {
    await createNotification({
      userId: appt.patient_user_id,
      type: 'appointment_cancelled',
      title: 'Appointment Cancelled',
      message: `Your appointment on ${appt.appointment_date} at ${String(appt.appointment_time).slice(0, 5)} has been cancelled. Reason: ${dto.cancellation_reason}`,
      referenceType: 'appointment',
      referenceId: id,
    });
  }

  return getAppointmentById(id, 'SuperAdmin', 0);
}

// ─── Reschedule ───────────────────────────────────────────────────────────────

export async function rescheduleAppointment(
  id: number,
  dto: RescheduleAppointmentDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const appt = await getAppointmentById(id, requestingRole, locationId);

  if (['Completed', 'Cancelled', 'No Show', 'Pending HR Approval'].includes(appt.status)) {
    throw ApiError.unprocessable(`Cannot reschedule an appointment with status "${appt.status}"`);
  }

  await pool.execute(
    `UPDATE appointments
     SET status = 'Rescheduled',
         appointment_date = ?,
         appointment_time = ?,
         reschedule_reason = ?
     WHERE id = ?`,
    [dto.appointment_date, dto.appointment_time, dto.reschedule_reason ?? null, id],
  );

  // Notify patient
  if (appt.patient_user_id) {
    await createNotification({
      userId: appt.patient_user_id,
      type: 'appointment_rescheduled',
      title: 'Appointment Rescheduled',
      message: `Your appointment has been rescheduled to ${dto.appointment_date} at ${dto.appointment_time.slice(0, 5)}.`,
      referenceType: 'appointment',
      referenceId: id,
    });
  }

  return getAppointmentById(id, 'SuperAdmin', 0);
}

// ─── Transfer ─────────────────────────────────────────────────────────────────

export async function transferAppointment(
  id: number,
  dto: TransferAppointmentDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const appt = await getAppointmentById(id, requestingRole, locationId);

  if (['Completed', 'Cancelled', 'No Show'].includes(appt.status)) {
    throw ApiError.unprocessable(`Cannot transfer an appointment with status "${appt.status}"`);
  }

  // Validate target doctor exists and belongs to the same location
  const [doctorRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, location_id, first_name, last_name FROM users WHERE id = ? AND role = 'Doctor' AND is_active = 1`,
    [dto.transferred_to_doctor_id],
  );
  if (!doctorRows.length) {
    throw ApiError.notFound('Target doctor');
  }
  const targetDoctor = doctorRows[0];
  if (requestingRole !== 'SuperAdmin' && targetDoctor.location_id !== locationId) {
    throw ApiError.unprocessable('Target doctor must be at the same location');
  }

  await pool.execute(
    `UPDATE appointments
     SET doctor_id = ?,
         transferred_to_doctor_id = ?,
         transfer_reason = ?
     WHERE id = ?`,
    [dto.transferred_to_doctor_id, dto.transferred_to_doctor_id, dto.transfer_reason ?? null, id],
  );

  // Notify patient
  if (appt.patient_user_id) {
    await createNotification({
      userId: appt.patient_user_id,
      type: 'appointment_transferred',
      title: 'Appointment Transferred',
      message: `Your appointment on ${appt.appointment_date} has been transferred to Dr. ${targetDoctor.first_name} ${targetDoctor.last_name}.`,
      referenceType: 'appointment',
      referenceId: id,
    });
  }

  // Notify the new doctor
  await createNotification({
    userId: dto.transferred_to_doctor_id,
    type: 'appointment_assigned',
    title: 'Appointment Assigned to You',
    message: `An appointment for patient ${appt.patient_name} on ${appt.appointment_date} at ${String(appt.appointment_time).slice(0, 5)} has been transferred to you.`,
    referenceType: 'appointment',
    referenceId: id,
  });

  return getAppointmentById(id, 'SuperAdmin', 0);
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

async function fetchVitalsRow(apptId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT av.*, CONCAT(u.first_name, ' ', u.last_name) AS recorded_by_name
     FROM appointment_vitals av
     JOIN users u ON u.id = av.recorded_by
     WHERE av.appointment_id = ? LIMIT 1`,
    [apptId],
  );
  return rows.length ? rows[0] : null;
}

async function fetchFindingsRow(apptId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT af.*, CONCAT(u.first_name, ' ', u.last_name) AS doctor_name
     FROM appointment_findings af
     JOIN users u ON u.id = af.doctor_id
     WHERE af.appointment_id = ? LIMIT 1`,
    [apptId],
  );
  return rows.length ? rows[0] : null;
}

// ─── Vitals ───────────────────────────────────────────────────────────────────

export async function getAppointmentVitals(
  apptId: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getAppointmentById(apptId, requestingRole, locationId, userId);
  return fetchVitalsRow(apptId);
}

export async function recordAppointmentVitals(
  apptId: number,
  dto: AppointmentVitalsDto,
  recordedBy: number,
  requestingRole: UserRole,
  locationId: number,
) {
  await getAppointmentById(apptId, requestingRole, locationId);

  const existing = await fetchVitalsRow(apptId);

  if (existing) {
    const fields: string[] = [];
    const params: (number | string | null)[] = [];
    if (dto.temperature      !== undefined) { fields.push('temperature = ?');      params.push(dto.temperature); }
    if (dto.pulse            !== undefined) { fields.push('pulse = ?');            params.push(dto.pulse); }
    if (dto.respiration_rate !== undefined) { fields.push('respiration_rate = ?'); params.push(dto.respiration_rate); }
    if (dto.systolic_bp      !== undefined) { fields.push('systolic_bp = ?');      params.push(dto.systolic_bp); }
    if (dto.diastolic_bp     !== undefined) { fields.push('diastolic_bp = ?');     params.push(dto.diastolic_bp); }
    if (dto.spo2             !== undefined) { fields.push('spo2 = ?');             params.push(dto.spo2); }
    if (dto.weight           !== undefined) { fields.push('weight = ?');           params.push(dto.weight); }
    if (dto.height           !== undefined) { fields.push('height = ?');           params.push(dto.height); }
    if (dto.pain_score       !== undefined) { fields.push('pain_score = ?');       params.push(dto.pain_score); }
    if (dto.notes            !== undefined) { fields.push('notes = ?');            params.push(dto.notes ?? null); }
    if (fields.length) {
      params.push(apptId);
      await pool.execute(
        `UPDATE appointment_vitals SET ${fields.join(', ')} WHERE appointment_id = ?`,
        params,
      );
    }
  } else {
    await pool.execute(
      `INSERT INTO appointment_vitals
         (appointment_id, temperature, pulse, respiration_rate, systolic_bp, diastolic_bp,
          spo2, weight, height, pain_score, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        apptId,
        dto.temperature      ?? null,
        dto.pulse            ?? null,
        dto.respiration_rate ?? null,
        dto.systolic_bp      ?? null,
        dto.diastolic_bp     ?? null,
        dto.spo2             ?? null,
        dto.weight           ?? null,
        dto.height           ?? null,
        dto.pain_score       ?? null,
        dto.notes            ?? null,
        recordedBy,
      ],
    );
  }

  return fetchVitalsRow(apptId);
}

// ─── Findings ─────────────────────────────────────────────────────────────────

export async function getAppointmentFindings(
  apptId: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getAppointmentById(apptId, requestingRole, locationId, userId);
  return fetchFindingsRow(apptId);
}

export async function addAppointmentFindings(
  apptId: number,
  dto: AppointmentFindingsDto,
  doctorId: number,
  requestingRole: UserRole,
  locationId: number,
) {
  await getAppointmentById(apptId, requestingRole, locationId);

  const existing = await fetchFindingsRow(apptId);
  if (existing) throw ApiError.unprocessable('Findings already recorded. Use PATCH to update.');

  await pool.execute(
    `INSERT INTO appointment_findings
       (appointment_id, chief_complaint, examination_notes, diagnosis, treatment_plan, follow_up_notes, doctor_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      apptId,
      dto.chief_complaint   ?? null,
      dto.examination_notes ?? null,
      dto.diagnosis         ?? null,
      dto.treatment_plan    ?? null,
      dto.follow_up_notes   ?? null,
      doctorId,
    ],
  );

  return fetchFindingsRow(apptId);
}

export async function updateAppointmentFindings(
  apptId: number,
  dto: AppointmentFindingsDto,
  requestingRole: UserRole,
  locationId: number,
) {
  await getAppointmentById(apptId, requestingRole, locationId);

  const existing = await fetchFindingsRow(apptId);
  if (!existing) throw ApiError.notFound('Appointment findings');

  const fields: string[] = [];
  const params: (string | null)[] = [];
  if (dto.chief_complaint   !== undefined) { fields.push('chief_complaint = ?');   params.push(dto.chief_complaint   ?? null); }
  if (dto.examination_notes !== undefined) { fields.push('examination_notes = ?'); params.push(dto.examination_notes ?? null); }
  if (dto.diagnosis         !== undefined) { fields.push('diagnosis = ?');         params.push(dto.diagnosis         ?? null); }
  if (dto.treatment_plan    !== undefined) { fields.push('treatment_plan = ?');    params.push(dto.treatment_plan    ?? null); }
  if (dto.follow_up_notes   !== undefined) { fields.push('follow_up_notes = ?');   params.push(dto.follow_up_notes   ?? null); }

  if (fields.length) {
    params.push(apptId as unknown as string);
    await pool.execute(
      `UPDATE appointment_findings SET ${fields.join(', ')} WHERE appointment_id = ?`,
      params,
    );
  }

  return fetchFindingsRow(apptId);
}

// ─── Patient appointment history ──────────────────────────────────────────────

export async function getPatientAppointmentHistory(
  patientId: number,
  excludeApptId: number,
  limit = 5,
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.id, ap.appointment_date, ap.appointment_time, ap.type, ap.status, ap.reason,
            CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name,
            af.diagnosis, af.chief_complaint, af.treatment_plan
     FROM appointments ap
     JOIN users doc ON doc.id = ap.doctor_id
     LEFT JOIN appointment_findings af ON af.appointment_id = ap.id
     WHERE ap.patient_id = ?
       AND ap.id != ?
       AND ap.status = 'Completed'
     ORDER BY ap.appointment_date DESC, ap.appointment_time DESC
     LIMIT ?`,
    [patientId, excludeApptId, limit],
  );
  return rows;
}
