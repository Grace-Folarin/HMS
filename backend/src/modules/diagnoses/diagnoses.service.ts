import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../../types/roles';
import { CreateDiagnosisDto, UpdateDiagnosisDto } from './diagnoses.validation';

const DIAG_SELECT = `
  SELECT d.*,
         CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name
  FROM diagnoses d
  JOIN users doc ON doc.id = d.doctor_id
  JOIN patients p ON p.id = d.patient_id
`;

export async function createDiagnosis(dto: CreateDiagnosisDto, doctorId: number) {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO diagnoses
       (admission_id, patient_id, doctor_id, icd10_code, diagnosis_name, type, consultation_notes, plan)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.admissionId,
      dto.patientId,
      doctorId,
      dto.icd10Code || null,
      dto.diagnosisName,
      dto.type,
      dto.consultationNotes || null,
      dto.plan || null,
    ],
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${DIAG_SELECT} WHERE d.id = ? LIMIT 1`,
    [result.insertId],
  );
  return rows[0];
}

export async function getDiagnosesByAdmission(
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
    `${DIAG_SELECT} WHERE d.admission_id = ? ORDER BY d.created_at DESC`,
    [admissionId],
  );
  return rows;
}

export async function getDiagnosisById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${DIAG_SELECT} WHERE d.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Diagnosis');
  return rows[0];
}

export async function updateDiagnosis(id: number, dto: UpdateDiagnosisDto, doctorId: number, requestingRole: UserRole) {
  const diag = await getDiagnosisById(id);
  if (requestingRole === 'Doctor' && diag.doctor_id !== doctorId) {
    throw ApiError.forbidden("Cannot update another doctor's diagnosis");
  }
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];
  if (dto.diagnosisName) { fields.push('diagnosis_name = ?'); params.push(dto.diagnosisName); }
  if (dto.type) { fields.push('type = ?'); params.push(dto.type); }
  if (dto.icd10Code !== undefined) { fields.push('icd10_code = ?'); params.push(dto.icd10Code); }
  if (dto.consultationNotes !== undefined) { fields.push('consultation_notes = ?'); params.push(dto.consultationNotes); }
  if (dto.plan !== undefined) { fields.push('plan = ?'); params.push(dto.plan); }
  if (!fields.length) throw ApiError.badRequest('Nothing to update');
  params.push(id);
  await pool.execute(`UPDATE diagnoses SET ${fields.join(', ')} WHERE id = ?`, params);
  return getDiagnosisById(id);
}

export async function confirmDiagnosis(id: number, doctorId: number) {
  const diag = await getDiagnosisById(id);
  if (diag.doctor_id !== doctorId) throw ApiError.forbidden("Cannot confirm another doctor's diagnosis");
  await pool.execute(
    `UPDATE diagnoses SET is_confirmed = 1, confirmed_at = NOW() WHERE id = ?`,
    [id],
  );
  return getDiagnosisById(id);
}
