import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import type { UserRole } from '../../types/roles';
import type { CreateReferralDto, UpdateReferralStatusDto } from './referrals.validation';
import { createNotification } from '../notifications/notifications.service';

const REFERRAL_SELECT = `
  SELECT r.*,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.mrn,
         CONCAT(fd.first_name, ' ', fd.last_name) AS from_doctor_name,
         CONCAT(td.first_name, ' ', td.last_name) AS to_doctor_name,
         tl.name AS to_location_name,
         l.name  AS location_name,
         a.admission_number
  FROM referrals r
  JOIN patients p   ON p.id = r.patient_id
  JOIN users fd     ON fd.id = r.from_doctor_id
  LEFT JOIN users td        ON td.id = r.to_doctor_id
  LEFT JOIN locations tl    ON tl.id = r.to_location_id
  JOIN locations l          ON l.id  = r.location_id
  LEFT JOIN admissions a    ON a.id  = r.admission_id
`;

function locationScope(role: UserRole) { return role !== 'SuperAdmin'; }

export async function listReferrals(
  query: { page?: string; limit?: string; status?: string; referral_type?: string; patient_id?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, offset, limitSql } = getPaginationParams({ page: query.page, limit: query.limit });
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (locationScope(requestingRole)) {
    conditions.push('r.location_id = ?');
    params.push(locationId);
  }
  if (query.status) { conditions.push('r.status = ?');        params.push(query.status); }
  if (query.referral_type) { conditions.push('r.referral_type = ?'); params.push(query.referral_type); }
  if (query.patient_id) { conditions.push('r.patient_id = ?');  params.push(Number(query.patient_id)); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[countRow]] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM referrals r ${where}`,
    params,
  );
  const total = (countRow as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${REFERRAL_SELECT} ${where} ORDER BY r.created_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getReferralById(id: number, requestingRole: UserRole, locationId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${REFERRAL_SELECT} WHERE r.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Referral');
  const ref = rows[0];
  if (locationScope(requestingRole) && ref.location_id !== locationId) throw ApiError.forbidden();
  return ref;
}

export async function createReferral(
  dto: CreateReferralDto,
  fromDoctorId: number,
  locationId: number,
) {
  // Verify patient belongs to location
  const [[patient]] = await pool.execute<RowDataPacket[]>(
    'SELECT id, first_name, last_name FROM patients WHERE id = ?',
    [dto.patient_id],
  );
  if (!patient) throw ApiError.notFound('Patient');

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO referrals
       (patient_id, admission_id, location_id, referral_type, from_doctor_id,
        to_doctor_id, to_location_id, to_facility_name, specialty, reason, urgency, clinical_summary)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.patient_id, dto.admission_id ?? null, locationId,
      dto.referral_type, fromDoctorId,
      dto.to_doctor_id     ?? null,
      dto.to_location_id   ?? null,
      dto.to_facility_name ?? null,
      dto.specialty        ?? null,
      dto.reason, dto.urgency,
      dto.clinical_summary ?? null,
    ],
  );

  const referral = await getReferralById(result.insertId, 'SuperAdmin', 0);

  // Notify receiving doctor (internal referrals only)
  if (dto.referral_type === 'Internal' && dto.to_doctor_id) {
    await createNotification({
      userId:        dto.to_doctor_id,
      type:          'referral_received',
      title:         'New Patient Referral',
      message:       `Dr. ${referral.from_doctor_name} referred ${referral.patient_name} to you. Reason: ${dto.reason.slice(0, 80)}`,
      referenceType: 'referral',
      referenceId:   result.insertId,
    });
  }

  return referral;
}

export async function updateReferralStatus(
  id: number,
  dto: UpdateReferralStatusDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const referral = await getReferralById(id, requestingRole, locationId);

  const TERMINAL = ['Completed', 'Cancelled', 'Rejected'];
  if (TERMINAL.includes(referral.status)) {
    throw ApiError.conflict(`Referral is already ${referral.status}`);
  }

  await pool.execute(
    'UPDATE referrals SET status = ?, response_notes = ? WHERE id = ?',
    [dto.status, dto.response_notes ?? null, id],
  );

  const updated = await getReferralById(id, requestingRole, locationId);

  // Notify the referring doctor of the status update
  await createNotification({
    userId:        referral.from_doctor_id as number,
    type:          'referral_status',
    title:         `Referral ${dto.status}`,
    message:       `Your referral for ${referral.patient_name} has been ${dto.status.toLowerCase()}`,
    referenceType: 'referral',
    referenceId:   id,
  });

  return updated;
}
