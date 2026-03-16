import { RowDataPacket, ResultSetHeader } from 'mysql2';
import bcrypt from 'bcryptjs';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { generateMRN } from '../../utils/generators';
import { CreatePatientDto, UpdatePatientDto } from './patients.validation';

const PATIENT_SELECT = `
  SELECT p.id, p.user_id, p.location_id, p.mrn, p.staff_category, p.first_name, p.last_name, p.other_names,
         p.date_of_birth, p.gender, p.blood_group, p.genotype, p.phone, p.email,
         p.address, p.city, p.state, p.nationality,
         p.next_of_kin_name, p.next_of_kin_phone, p.next_of_kin_relation,
         p.allergies, p.is_active, p.registered_by, p.created_at, p.updated_at,
         CONCAT(u.first_name, ' ', u.last_name) AS registered_by_name,
         l.name AS location_name,
         pu.email AS portal_email, pu.is_active AS portal_active,
         (p.user_id IS NOT NULL) AS has_portal_access,
         i.provider_name, i.policy_number, i.coverage_type, i.expiry_date, i.is_active AS insurance_active
  FROM patients p
  JOIN users u ON u.id = p.registered_by
  JOIN locations l ON l.id = p.location_id
  LEFT JOIN users pu ON pu.id = p.user_id
  LEFT JOIN insurance_info i ON i.patient_id = p.id
`;

function locationScope(role: UserRole): boolean {
  return role !== 'SuperAdmin';
}

export async function listPatients(
  query: { page?: string; limit?: string; q?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, offset: _offset, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = ['p.is_active = 1'];

  if (locationScope(requestingRole)) {
    conditions.push('p.location_id = ?');
    params.push(locationId);
  }

  if (query.q) {
    const searchTerm = `%${query.q}%`;
    conditions.push('(p.first_name LIKE ? OR p.last_name LIKE ? OR p.mrn LIKE ? OR p.phone LIKE ?)');
    params.push(searchTerm, searchTerm, searchTerm, searchTerm);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM patients p ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${PATIENT_SELECT} ${where} ORDER BY p.created_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getPatientById(
  id: number,
  requestingRole: UserRole,
  locationId: number,
  patientUserId?: number,
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${PATIENT_SELECT} WHERE p.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Patient');
  const patient = rows[0];

  if (requestingRole === 'Patient' && patient.user_id !== patientUserId) {
    throw ApiError.forbidden();
  }
  if (locationScope(requestingRole) && requestingRole !== 'Patient' && patient.location_id !== locationId) {
    throw ApiError.forbidden();
  }
  return patient;
}

export async function createPatient(dto: CreatePatientDto, registeredBy: number, locationId: number) {
  const mrn = await generateMRN();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.execute<ResultSetHeader>(
      `INSERT INTO patients
         (location_id, mrn, staff_category, first_name, last_name, other_names, date_of_birth, gender,
          blood_group, genotype, phone, email, address, city, state, nationality,
          next_of_kin_name, next_of_kin_phone, next_of_kin_relation, allergies, registered_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        locationId,
        mrn,
        dto.staff_category || null,
        dto.first_name,
        dto.last_name,
        dto.other_names || null,
        dto.date_of_birth,
        dto.gender,
        dto.blood_group || 'Unknown',
        dto.genotype || 'Unknown',
        dto.phone || null,
        dto.email || null,
        dto.address || null,
        dto.city || null,
        dto.state || null,
        dto.nationality || 'Nigerian',
        dto.next_of_kin_name || null,
        dto.next_of_kin_phone || null,
        dto.next_of_kin_relation || null,
        dto.allergies || null,
        registeredBy,
      ],
    );

    const patientId = result.insertId;

    if (dto.insurance) {
      await conn.execute(
        `INSERT INTO insurance_info (patient_id, provider_name, policy_number, group_number, coverage_type, expiry_date)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          patientId,
          dto.insurance.provider_name,
          dto.insurance.policy_number,
          dto.insurance.group_number || null,
          dto.insurance.coverage_type,
          dto.insurance.expiry_date || null,
        ],
      );
    }

    await conn.commit();
    return getPatientById(patientId, 'SuperAdmin', 0);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function updatePatient(
  id: number,
  dto: UpdatePatientDto,
  requestingRole: UserRole,
  locationId: number,
) {
  await getPatientById(id, requestingRole, locationId);
  const fieldMap: Record<string, string> = {
    first_name: 'first_name',
    last_name: 'last_name',
    other_names: 'other_names',
    date_of_birth: 'date_of_birth',
    gender: 'gender',
    blood_group: 'blood_group',
    genotype: 'genotype',
    phone: 'phone',
    email: 'email',
    address: 'address',
    city: 'city',
    state: 'state',
    nationality: 'nationality',
    next_of_kin_name: 'next_of_kin_name',
    next_of_kin_phone: 'next_of_kin_phone',
    next_of_kin_relation: 'next_of_kin_relation',
    allergies: 'allergies',
  };

  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];
  for (const [key, col] of Object.entries(fieldMap)) {
    if (dto[key as keyof UpdatePatientDto] !== undefined) {
      fields.push(`${col} = ?`);
      params.push(dto[key as keyof UpdatePatientDto] as string | number | boolean | null);
    }
  }
  if (!fields.length) throw ApiError.badRequest('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE patients SET ${fields.join(', ')} WHERE id = ?`, params);
  return getPatientById(id, requestingRole, locationId);
}

export async function getPatientAdmissions(patientId: number, requestingRole: UserRole, locationId: number) {
  await getPatientById(patientId, requestingRole, locationId);
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT a.*, CONCAT(d.first_name, ' ', d.last_name) AS doctor_name
     FROM admissions a
     LEFT JOIN users d ON d.id = a.attending_doctor_id
     WHERE a.patient_id = ?
     ORDER BY a.admitted_at DESC`,
    [patientId],
  );
  return rows;
}

export async function getPatientTimeline(patientId: number, requestingRole: UserRole, locationId: number) {
  await getPatientById(patientId, requestingRole, locationId);

  const [admissions] = await pool.execute<RowDataPacket[]>(
    `SELECT 'admission' AS type, a.id, a.chief_complaint AS title,
            a.status, a.admitted_at AS event_time,
            CONCAT(d.first_name, ' ', d.last_name) AS actor,
            a.triage_level AS extra
     FROM admissions a
     LEFT JOIN users d ON d.id = a.attending_doctor_id
     WHERE a.patient_id = ?`,
    [patientId],
  );

  const [vitals] = await pool.execute<RowDataPacket[]>(
    `SELECT 'vital' AS type, v.id,
            CONCAT('BP: ', IFNULL(v.blood_pressure, '—'), ' | Temp: ', IFNULL(v.temperature, '—'), '°C') AS title,
            NULL AS status, v.recorded_at AS event_time,
            CONCAT(u.first_name, ' ', u.last_name) AS actor, NULL AS extra
     FROM vitals v
     JOIN admissions a ON a.id = v.admission_id
     LEFT JOIN users u ON u.id = v.recorded_by
     WHERE a.patient_id = ?`,
    [patientId],
  );

  const [diagnoses] = await pool.execute<RowDataPacket[]>(
    `SELECT 'diagnosis' AS type, d.id,
            d.diagnosis_description AS title,
            d.status, d.created_at AS event_time,
            CONCAT(u.first_name, ' ', u.last_name) AS actor,
            d.icd_code AS extra
     FROM diagnoses d
     JOIN admissions a ON a.id = d.admission_id
     LEFT JOIN users u ON u.id = d.created_by
     WHERE a.patient_id = ?`,
    [patientId],
  );

  const [prescriptions] = await pool.execute<RowDataPacket[]>(
    `SELECT 'prescription' AS type, pr.id,
            CONCAT(m.name, ' — ', pr.dosage) AS title,
            pr.status, pr.prescribed_at AS event_time,
            CONCAT(u.first_name, ' ', u.last_name) AS actor,
            pr.frequency AS extra
     FROM prescriptions pr
     JOIN medications m ON m.id = pr.medication_id
     JOIN admissions a ON a.id = pr.admission_id
     LEFT JOIN users u ON u.id = pr.prescribed_by
     WHERE a.patient_id = ?`,
    [patientId],
  );

  const [labOrders] = await pool.execute<RowDataPacket[]>(
    `SELECT 'lab_order' AS type, lo.id,
            lo.test_name AS title,
            lo.status, lo.created_at AS event_time,
            CONCAT(u.first_name, ' ', u.last_name) AS actor,
            lo.priority AS extra
     FROM lab_orders lo
     LEFT JOIN users u ON u.id = lo.ordered_by
     WHERE lo.patient_id = ?`,
    [patientId],
  );

  const [appointments] = await pool.execute<RowDataPacket[]>(
    `SELECT 'appointment' AS type, ap.id,
            CONCAT(ap.type, ': ', IFNULL(ap.reason, 'No reason specified')) AS title,
            ap.status,
            CAST(CONCAT(ap.appointment_date, ' ', ap.appointment_time) AS DATETIME) AS event_time,
            CONCAT(u.first_name, ' ', u.last_name) AS actor,
            ap.type AS extra
     FROM appointments ap
     LEFT JOIN users u ON u.id = ap.doctor_id
     WHERE ap.patient_id = ?`,
    [patientId],
  );

  const timeline = [
    ...admissions,
    ...vitals,
    ...diagnoses,
    ...prescriptions,
    ...labOrders,
    ...appointments,
  ].sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime());

  return timeline;
}

// ─── Portal Access ─────────────────────────────────────────────────────────────

export async function createPatientPortalAccess(
  patientId: number,
  dto: { email: string; password: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const patient = await getPatientById(patientId, requestingRole, locationId) as RowDataPacket;

  if (patient.user_id) {
    throw ApiError.conflict('This patient already has a portal account');
  }

  // Ensure email is not taken
  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [dto.email],
  );
  if (existing.length) throw ApiError.conflict('Email address is already in use');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const hash = await bcrypt.hash(dto.password, 12);
    const [result] = await conn.execute<ResultSetHeader>(
      `INSERT INTO users (location_id, first_name, last_name, email, phone, password_hash, role)
       VALUES (?, ?, ?, ?, ?, ?, 'Patient')`,
      [patient.location_id, patient.first_name, patient.last_name, dto.email, patient.phone ?? null, hash],
    );
    await conn.execute('UPDATE patients SET user_id = ? WHERE id = ?', [result.insertId, patientId]);
    await conn.commit();
    return getPatientById(patientId, 'SuperAdmin', 0);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function updatePatientPortalAccess(
  patientId: number,
  dto: { email?: string; newPassword?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const patient = await getPatientById(patientId, requestingRole, locationId) as RowDataPacket;
  const userId = patient.user_id as number | null;

  if (!userId) throw ApiError.badRequest('This patient does not have a portal account yet');

  const fields: string[] = [];
  const params: (string | number)[] = [];

  if (dto.email) {
    const [dup] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1',
      [dto.email, userId],
    );
    if (dup.length) throw ApiError.conflict('Email address is already in use');
    fields.push('email = ?');
    params.push(dto.email);
  }

  if (dto.newPassword) {
    fields.push('password_hash = ?');
    params.push(await bcrypt.hash(dto.newPassword, 12));
  }

  if (!fields.length) throw ApiError.badRequest('Provide a new email or password');

  params.push(userId);
  await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
  return getPatientById(patientId, 'SuperAdmin', 0);
}
