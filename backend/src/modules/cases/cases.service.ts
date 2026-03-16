import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { createNotification } from '../notifications/notifications.service';
import {
  CreateCaseDto,
  UpdateCaseDto,
  CreateCaseNoteDto,
  CreateConsultationDto,
  RespondConsultationDto,
} from './cases.validation';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateCaseNumber(): string {
  const now = new Date();
  const yy  = String(now.getFullYear()).slice(2);
  const mm  = String(now.getMonth() + 1).padStart(2, '0');
  const dd  = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(Math.random() * 9000) + 1000);
  return `CASE-${yy}${mm}${dd}-${rand}`;
}

const CASE_SELECT = `
  SELECT c.*,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
         CONCAT(d.first_name, ' ', d.last_name) AS doctor_name,
         CONCAT(o.first_name, ' ', o.last_name) AS opened_by_name
  FROM cases c
  JOIN patients p ON p.id = c.patient_id
  JOIN users    d ON d.id = c.primary_doctor_id
  JOIN users    o ON o.id = c.opened_by
`;

// ─── Cases CRUD ───────────────────────────────────────────────────────────────

export async function listCases(
  query: {
    page?: string; limit?: string; status?: string; priority?: string;
    patient_id?: string; doctor_id?: string;
  },
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  const { page, limit, limitSql } = getPaginationParams(query);
  const params: (string | number | null)[] = [];
  const conditions: string[] = [];

  if (requestingRole !== 'SuperAdmin' && requestingRole !== 'Patient') {
    conditions.push('c.location_id = ?');
    params.push(locationId);
  }
  // Patients only see cases opened for them
  if (requestingRole === 'Patient') {
    conditions.push('c.patient_id = (SELECT id FROM patients WHERE user_id = ? LIMIT 1)');
    params.push(userId);
  }
  // Doctors only see their own cases or cases where they are a consultant
  if (requestingRole === 'Doctor') {
    conditions.push('(c.primary_doctor_id = ? OR EXISTS (SELECT 1 FROM case_consultations cc WHERE cc.case_id = c.id AND cc.consultant_id = ?))');
    params.push(userId, userId);
  }

  if (query.status)    { conditions.push('c.status = ?');    params.push(query.status); }
  if (query.priority)  { conditions.push('c.priority = ?');  params.push(query.priority); }
  if (query.patient_id){ conditions.push('c.patient_id = ?');params.push(Number(query.patient_id)); }
  if (query.doctor_id) { conditions.push('c.primary_doctor_id = ?'); params.push(Number(query.doctor_id)); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM cases c ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${CASE_SELECT} ${where} ORDER BY c.created_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getCaseById(
  id: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${CASE_SELECT} WHERE c.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Case');
  const c = rows[0];

  if (requestingRole !== 'SuperAdmin' && requestingRole !== 'Patient' && c.location_id !== locationId) {
    throw ApiError.forbidden();
  }
  // Patient can only view cases that belong to them
  if (requestingRole === 'Patient') {
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
      [userId],
    );
    if (!patRows.length || (patRows[0] as RowDataPacket).id !== c.patient_id) {
      throw ApiError.forbidden();
    }
  }
  // Doctor must be primary or consultant
  if (requestingRole === 'Doctor') {
    const [consult] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM case_consultations WHERE case_id = ? AND consultant_id = ? LIMIT 1',
      [id, userId],
    );
    if (c.primary_doctor_id !== userId && !consult.length) {
      throw ApiError.forbidden();
    }
  }

  return c;
}

export async function createCase(
  dto: CreateCaseDto,
  doctorId: number,
  locationId: number,
) {
  // Verify patient is at this location
  const [patRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM patients WHERE id = ? AND location_id = ?',
    [dto.patient_id, locationId],
  );
  if (!patRows.length) throw ApiError.notFound('Patient');

  let caseNumber = generateCaseNumber();
  // Retry once on collision (very unlikely)
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO cases
         (case_number, patient_id, location_id, primary_doctor_id, opened_by,
          title, case_type, priority, status, initial_symptoms, preliminary_assessment, investigation_plan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?)`,
      [
        caseNumber,
        dto.patient_id,
        locationId,
        doctorId,
        doctorId,
        dto.title,
        dto.case_type,
        dto.priority,
        dto.initial_symptoms,
        dto.preliminary_assessment || null,
        dto.investigation_plan     || null,
      ],
    );
    return getCaseById(result.insertId, 'SuperAdmin', 0, 0);
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      caseNumber = generateCaseNumber();
      const [result] = await pool.execute<ResultSetHeader>(
        `INSERT INTO cases
           (case_number, patient_id, location_id, primary_doctor_id, opened_by,
            title, case_type, priority, status, initial_symptoms, preliminary_assessment, investigation_plan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?)`,
        [
          caseNumber, dto.patient_id, locationId, doctorId, doctorId,
          dto.title, dto.case_type, dto.priority,
          dto.initial_symptoms, dto.preliminary_assessment || null, dto.investigation_plan || null,
        ],
      );
      return getCaseById(result.insertId, 'SuperAdmin', 0, 0);
    }
    throw err;
  }
}

export async function updateCase(
  id: number,
  dto: UpdateCaseDto,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  const c = await getCaseById(id, requestingRole, locationId, userId);

  if (c.status === 'Closed') {
    throw ApiError.unprocessable('Cannot update a closed case');
  }

  const fields: string[] = [];
  const params: (string | number | null)[] = [];

  if (dto.title                  !== undefined) { fields.push('title = ?');                  params.push(dto.title); }
  if (dto.case_type              !== undefined) { fields.push('case_type = ?');              params.push(dto.case_type); }
  if (dto.priority               !== undefined) { fields.push('priority = ?');               params.push(dto.priority); }
  if (dto.status                 !== undefined) { fields.push('status = ?');                 params.push(dto.status); }
  if (dto.preliminary_assessment !== undefined) { fields.push('preliminary_assessment = ?'); params.push(dto.preliminary_assessment); }
  if (dto.investigation_plan     !== undefined) { fields.push('investigation_plan = ?');     params.push(dto.investigation_plan); }
  if (dto.final_diagnosis        !== undefined) { fields.push('final_diagnosis = ?');        params.push(dto.final_diagnosis); }
  if (dto.resolution_notes       !== undefined) { fields.push('resolution_notes = ?');       params.push(dto.resolution_notes); }

  // Auto-set timestamps for terminal statuses
  if (dto.status === 'Resolved') { fields.push('resolved_at = NOW()'); }
  if (dto.status === 'Closed')   { fields.push('closed_at = NOW()'); }

  if (!fields.length) throw ApiError.unprocessable('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE cases SET ${fields.join(', ')} WHERE id = ?`, params);

  // Add a status-change note if status changed
  if (dto.status && dto.status !== c.status) {
    await pool.execute(
      `INSERT INTO case_notes (case_id, author_id, note_type, content) VALUES (?, ?, 'Status Change', ?)`,
      [id, userId, `Case status changed from "${c.status}" to "${dto.status}"`],
    );
  }

  return getCaseById(id, 'SuperAdmin', 0, 0);
}

export async function closeCase(
  id: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getCaseById(id, requestingRole, locationId, userId);
  await pool.execute(
    `UPDATE cases SET status = 'Closed', closed_at = NOW() WHERE id = ?`,
    [id],
  );
  await pool.execute(
    `INSERT INTO case_notes (case_id, author_id, note_type, content) VALUES (?, ?, 'Status Change', 'Case has been closed.')`,
    [id, userId],
  );
  return getCaseById(id, 'SuperAdmin', 0, 0);
}

// ─── Case Notes ───────────────────────────────────────────────────────────────

export async function listCaseNotes(
  caseId: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getCaseById(caseId, requestingRole, locationId, userId);

  const isDoctor = requestingRole === 'Doctor';
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT cn.*,
            CONCAT(u.first_name, ' ', u.last_name) AS author_name,
            u.role AS author_role
     FROM case_notes cn
     JOIN users u ON u.id = cn.author_id
     WHERE cn.case_id = ?
       ${isDoctor ? '' : 'AND cn.is_private = 0'}
     ORDER BY cn.created_at ASC`,
    [caseId],
  );
  return rows;
}

export async function addCaseNote(
  caseId: number,
  dto: CreateCaseNoteDto,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  const c = await getCaseById(caseId, requestingRole, locationId, userId);
  if (c.status === 'Closed') throw ApiError.unprocessable('Cannot add notes to a closed case');

  // Only doctors may create private notes
  const isPrivate = requestingRole === 'Doctor' ? (dto.is_private ? 1 : 0) : 0;

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO case_notes (case_id, author_id, note_type, content, is_private) VALUES (?, ?, ?, ?, ?)`,
    [caseId, userId, dto.note_type, dto.content, isPrivate],
  );

  const [[note]] = await pool.execute<RowDataPacket[]>(
    `SELECT cn.*, CONCAT(u.first_name, ' ', u.last_name) AS author_name, u.role AS author_role
     FROM case_notes cn JOIN users u ON u.id = cn.author_id WHERE cn.id = ?`,
    [result.insertId],
  );
  return note;
}

// ─── Case Consultations ───────────────────────────────────────────────────────

export async function listCaseConsultations(
  caseId: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getCaseById(caseId, requestingRole, locationId, userId);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT cc.*,
            CONCAT(req.first_name, ' ', req.last_name)  AS requested_by_name,
            CONCAT(con.first_name, ' ', con.last_name)  AS consultant_name
     FROM case_consultations cc
     JOIN users req ON req.id = cc.requested_by
     JOIN users con ON con.id = cc.consultant_id
     WHERE cc.case_id = ?
     ORDER BY cc.created_at DESC`,
    [caseId],
  );
  return rows;
}

export async function requestConsultation(
  caseId: number,
  dto: CreateConsultationDto,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  const c = await getCaseById(caseId, requestingRole, locationId, userId);

  if (c.status === 'Closed') throw ApiError.unprocessable('Cannot request consultation on a closed case');
  if (c.primary_doctor_id !== userId) throw ApiError.forbidden('Only the primary doctor can request consultations');

  // Verify consultant is a doctor at the same location
  const [docRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, location_id, first_name, last_name, user_id FROM users WHERE id = ? AND role = 'Doctor' AND is_active = 1`,
    [dto.consultant_id],
  );
  if (!docRows.length) throw ApiError.notFound('Consultant doctor');
  const consultant = docRows[0];
  if (requestingRole !== 'SuperAdmin' && consultant.location_id !== locationId) {
    throw ApiError.unprocessable('Consultant must be at the same location');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO case_consultations (case_id, requested_by, consultant_id, request_notes) VALUES (?, ?, ?, ?)`,
    [caseId, userId, dto.consultant_id, dto.request_notes],
  );

  // Log note in case timeline
  await pool.execute(
    `INSERT INTO case_notes (case_id, author_id, note_type, content) VALUES (?, ?, 'Consultation', ?)`,
    [caseId, userId, `Consultation requested from Dr. ${consultant.first_name} ${consultant.last_name}`],
  );

  // Notify the consultant
  await createNotification({
    userId: dto.consultant_id,
    type: 'consultation_request',
    title: 'New Consultation Request',
    message: `You have been requested for a consultation on case "${c.title}" for patient ${c.patient_name}.`,
    referenceType: 'case',
    referenceId: caseId,
  });

  const [[consult]] = await pool.execute<RowDataPacket[]>(
    `SELECT cc.*,
            CONCAT(req.first_name, ' ', req.last_name) AS requested_by_name,
            CONCAT(con.first_name, ' ', con.last_name) AS consultant_name
     FROM case_consultations cc
     JOIN users req ON req.id = cc.requested_by
     JOIN users con ON con.id = cc.consultant_id
     WHERE cc.id = ?`,
    [result.insertId],
  );
  return consult;
}

export async function respondToConsultation(
  caseId: number,
  consultationId: number,
  dto: RespondConsultationDto,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getCaseById(caseId, requestingRole, locationId, userId);

  const [[consult]] = await pool.execute<RowDataPacket[]>(
    'SELECT * FROM case_consultations WHERE id = ? AND case_id = ?',
    [consultationId, caseId],
  );
  if (!consult) throw ApiError.notFound('Consultation');
  if (consult.consultant_id !== userId) throw ApiError.forbidden('Only the assigned consultant can respond');
  if (consult.status !== 'Pending' && consult.status !== 'Accepted') {
    throw ApiError.unprocessable('This consultation has already been resolved');
  }

  await pool.execute(
    `UPDATE case_consultations SET status = ?, response_notes = ?, responded_at = NOW() WHERE id = ?`,
    [dto.status, dto.response_notes, consultationId],
  );

  // Log in case timeline
  await pool.execute(
    `INSERT INTO case_notes (case_id, author_id, note_type, content) VALUES (?, ?, 'Consultation', ?)`,
    [caseId, userId, `Consultation response (${dto.status}): ${dto.response_notes}`],
  );

  // Notify primary doctor
  await createNotification({
    userId: consult.requested_by,
    type: 'consultation_response',
    title: 'Consultation Response Received',
    message: `Dr. consultant has responded to the consultation request for case ID ${caseId} with status: ${dto.status}.`,
    referenceType: 'case',
    referenceId: caseId,
  });

  const [[updated]] = await pool.execute<RowDataPacket[]>(
    `SELECT cc.*,
            CONCAT(req.first_name, ' ', req.last_name) AS requested_by_name,
            CONCAT(con.first_name, ' ', con.last_name) AS consultant_name
     FROM case_consultations cc
     JOIN users req ON req.id = cc.requested_by
     JOIN users con ON con.id = cc.consultant_id
     WHERE cc.id = ?`,
    [consultationId],
  );
  return updated;
}

// ─── Linked appointments for a case ──────────────────────────────────────────

export async function getCaseAppointments(
  caseId: number,
  requestingRole: UserRole,
  locationId: number,
  userId: number,
) {
  await getCaseById(caseId, requestingRole, locationId, userId);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.*,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
            CONCAT(d.first_name, ' ', d.last_name) AS doctor_name
     FROM appointments ap
     JOIN patients p ON p.id = ap.patient_id
     JOIN users    d ON d.id = ap.doctor_id
     WHERE ap.case_id = ?
     ORDER BY ap.appointment_date DESC, ap.appointment_time DESC`,
    [caseId],
  );
  return rows;
}
