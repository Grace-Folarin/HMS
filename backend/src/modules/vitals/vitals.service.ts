import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../../types/roles';
import { CreateVitalsDto } from './vitals.validation';

const VITALS_SELECT = `
  SELECT v.*, CONCAT(u.first_name, ' ', u.last_name) AS recorded_by_name
  FROM vital_signs v
  JOIN users u ON u.id = v.recorded_by
`;

export async function createVitals(dto: CreateVitalsDto, recordedBy: number) {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO vital_signs
       (admission_id, patient_id, recorded_by, temperature_c, pulse_bpm, respiration_rpm,
        bp_systolic, bp_diastolic, spo2_percent, weight_kg, height_cm, pain_score, notes, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.admissionId,
      dto.patientId,
      recordedBy,
      dto.temperatureC ?? null,
      dto.pulseBpm ?? null,
      dto.respirationRpm ?? null,
      dto.bpSystolic ?? null,
      dto.bpDiastolic ?? null,
      dto.spo2Percent ?? null,
      dto.weightKg ?? null,
      dto.heightCm ?? null,
      dto.painScore ?? null,
      dto.notes ?? null,
      dto.recordedAt ?? new Date(),
    ],
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${VITALS_SELECT} WHERE v.id = ? LIMIT 1`,
    [result.insertId],
  );
  return rows[0];
}

export async function getVitalsByAdmission(
  admissionId: number,
  requestingRole: UserRole,
  locationId: number,
) {
  // Verify admission access
  const [admRows] = await pool.execute<RowDataPacket[]>(
    'SELECT location_id FROM admissions WHERE id = ? LIMIT 1',
    [admissionId],
  );
  if (!admRows.length) throw ApiError.notFound('Admission');
  if (requestingRole !== 'SuperAdmin' && admRows[0].location_id !== locationId) {
    throw ApiError.forbidden();
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${VITALS_SELECT} WHERE v.admission_id = ? ORDER BY v.recorded_at DESC`,
    [admissionId],
  );
  return rows;
}

export async function getVitalById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${VITALS_SELECT} WHERE v.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Vital record');
  return rows[0];
}
