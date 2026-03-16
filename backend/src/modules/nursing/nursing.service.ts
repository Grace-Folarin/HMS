import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../../types/roles';
import { CreateNursingNoteDto } from './nursing.validation';

export async function createNursingNote(dto: CreateNursingNoteDto, nurseId: number) {
  // Look up patient_id from the admission
  const [admRows] = await pool.execute<RowDataPacket[]>(
    'SELECT patient_id, location_id FROM admissions WHERE id = ? LIMIT 1',
    [dto.admissionId],
  );
  if (!admRows.length) throw ApiError.notFound('Admission');
  const patientId = admRows[0].patient_id as number;

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO nursing_notes (admission_id, patient_id, nurse_id, note_type, content, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      dto.admissionId,
      patientId,
      nurseId,
      dto.noteType,
      dto.content,
      dto.recordedAt ? new Date(dto.recordedAt) : new Date(),
    ],
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT n.id, n.admission_id, n.patient_id, n.nurse_id, n.note_type, n.content AS note,
            n.recorded_at, n.created_at,
            CONCAT(u.first_name, ' ', u.last_name) AS nurse_name
     FROM nursing_notes n JOIN users u ON u.id = n.nurse_id
     WHERE n.id = ? LIMIT 1`,
    [result.insertId],
  );
  return rows[0];
}

export async function getNursingNotesByAdmission(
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
    `SELECT n.id, n.admission_id, n.patient_id, n.nurse_id, n.note_type, n.content AS note,
            n.recorded_at, n.created_at,
            CONCAT(u.first_name, ' ', u.last_name) AS nurse_name
     FROM nursing_notes n JOIN users u ON u.id = n.nurse_id
     WHERE n.admission_id = ? ORDER BY n.recorded_at DESC`,
    [admissionId],
  );
  return rows;
}
