import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { generateAdmissionNumber } from '../../utils/generators';
import {
  CreateAdmissionDto,
  TriageAdmissionDto,
  UpdateAdmissionDto,
  DischargeAdmissionDto,
} from './admissions.validation';

const ADMISSION_SELECT = `
  SELECT a.*,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn, p.date_of_birth, p.gender,
         CONCAT(doc.first_name, ' ', doc.last_name) AS attending_doctor_name,
         CONCAT(adm.first_name, ' ', adm.last_name) AS admitted_by_name,
         CONCAT(nurse.first_name, ' ', nurse.last_name) AS triaged_by_name
  FROM admissions a
  JOIN patients p ON p.id = a.patient_id
  LEFT JOIN users doc ON doc.id = a.attending_doctor_id
  JOIN users adm ON adm.id = a.admitted_by
  LEFT JOIN users nurse ON nurse.id = a.triaged_by
`;

function locationScope(role: UserRole): boolean {
  return role !== 'SuperAdmin';
}

export async function listAdmissions(
  query: { page?: string; limit?: string; status?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, offset: _offset, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (locationScope(requestingRole)) {
    conditions.push('a.location_id = ?');
    params.push(locationId);
  }

  if (query.status) {
    conditions.push('a.status = ?');
    params.push(query.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM admissions a ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${ADMISSION_SELECT} ${where} ORDER BY a.admitted_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getAdmissionById(id: number, requestingRole: UserRole, locationId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${ADMISSION_SELECT} WHERE a.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Admission');
  const admission = rows[0];
  if (locationScope(requestingRole) && admission.location_id !== locationId) {
    throw ApiError.forbidden();
  }
  return admission;
}

export async function createAdmission(
  dto: CreateAdmissionDto,
  admittedBy: number,
  locationId: number,
) {
  const admissionNumber = await generateAdmissionNumber();
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO admissions
       (patient_id, location_id, admission_number, admitted_by, attending_doctor_id,
        ward, bed_number, chief_complaint, triage_level, triage_notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.patient_id,
      locationId,
      admissionNumber,
      admittedBy,
      dto.attending_doctor_id || null,
      dto.ward || null,
      dto.bed_number || null,
      dto.chief_complaint,
      dto.triage_level,
      dto.triage_notes || null,
    ],
  );
  return getAdmissionById(result.insertId, 'SuperAdmin', 0);
}

export async function triageAdmission(
  id: number,
  dto: TriageAdmissionDto,
  nurseId: number,
  requestingRole: UserRole,
  locationId: number,
) {
  await getAdmissionById(id, requestingRole, locationId);
  await pool.execute(
    `UPDATE admissions
     SET triage_level = ?, triage_notes = ?, triaged_by = ?, triaged_at = NOW(),
         ward = ?, bed_number = ?, attending_doctor_id = ?
     WHERE id = ?`,
    [dto.triage_level, dto.triage_notes || null, nurseId,
     dto.ward || null, dto.bed_number || null, dto.attending_doctor_id || null, id],
  );
  return getAdmissionById(id, requestingRole, locationId);
}

export async function updateAdmission(
  id: number,
  dto: UpdateAdmissionDto,
  requestingRole: UserRole,
  locationId: number,
) {
  await getAdmissionById(id, requestingRole, locationId);
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];
  if (dto.ward !== undefined) { fields.push('ward = ?'); params.push(dto.ward); }
  if (dto.bed_number !== undefined) { fields.push('bed_number = ?'); params.push(dto.bed_number); }
  if (dto.attending_doctor_id !== undefined) { fields.push('attending_doctor_id = ?'); params.push(dto.attending_doctor_id); }
  if (!fields.length) throw ApiError.unprocessable('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE admissions SET ${fields.join(', ')} WHERE id = ?`, params);
  return getAdmissionById(id, requestingRole, locationId);
}

export async function dischargeAdmission(
  id: number,
  dto: DischargeAdmissionDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const admission = await getAdmissionById(id, requestingRole, locationId);
  if (admission.status === 'Discharged') throw ApiError.conflict('Patient already discharged');
  await pool.execute(
    `UPDATE admissions SET status = 'Discharged', discharged_at = NOW(), discharge_summary = ? WHERE id = ?`,
    [dto.discharge_summary || null, id],
  );
  return getAdmissionById(id, requestingRole, locationId);
}
