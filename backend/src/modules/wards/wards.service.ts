import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import type { UserRole } from '../../types/roles';
import type {
  CreateWardDto, UpdateWardDto, CreateBedDto, UpdateBedStatusDto, AssignBedDto,
} from './wards.validation';

const WARD_SELECT = `
  SELECT w.*,
         l.name AS location_name,
         COUNT(b.id) AS bed_count,
         SUM(b.status = 'Available') AS available_beds,
         SUM(b.status = 'Occupied')  AS occupied_beds
  FROM wards w
  JOIN locations l ON l.id = w.location_id
  LEFT JOIN beds b ON b.ward_id = w.id
`;

const BED_SELECT = `
  SELECT b.*,
         w.name AS ward_name,
         CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
         p.mrn,
         a.admission_number
  FROM beds b
  JOIN wards w ON w.id = b.ward_id
  LEFT JOIN admissions a ON a.id = b.current_admission_id
  LEFT JOIN patients p   ON p.id = a.patient_id
`;

function locationScope(role: UserRole) { return role !== 'SuperAdmin'; }

// ── Wards ──────────────────────────────────────────────────────────────────

export async function listWards(
  query: { page?: string; limit?: string; active?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, offset, limitSql } = getPaginationParams({ page: query.page, limit: query.limit });
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (locationScope(requestingRole)) {
    conditions.push('w.location_id = ?');
    params.push(locationId);
  }
  if (query.active !== undefined) {
    conditions.push('w.is_active = ?');
    params.push(query.active === 'true' ? 1 : 0);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[countRow]] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM wards w ${where}`,
    params,
  );
  const total = (countRow as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${WARD_SELECT} ${where} GROUP BY w.id ORDER BY w.name ASC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getWardById(id: number, requestingRole: UserRole, locationId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${WARD_SELECT} WHERE w.id = ? GROUP BY w.id LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Ward');
  const ward = rows[0];
  if (locationScope(requestingRole) && ward.location_id !== locationId) throw ApiError.forbidden();
  return ward;
}

export async function createWard(dto: CreateWardDto, locationId: number) {
  // unique code check
  const [[existing]] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM wards WHERE location_id = ? AND code = ?',
    [locationId, dto.code.toUpperCase()],
  );
  if (existing) throw ApiError.conflict(`Ward code '${dto.code}' already exists`);

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO wards (location_id, name, code, type, total_beds)
     VALUES (?, ?, ?, ?, ?)`,
    [locationId, dto.name, dto.code.toUpperCase(), dto.type, dto.total_beds],
  );
  return getWardById(result.insertId, 'SuperAdmin', 0);
}

export async function updateWard(
  id: number,
  dto: UpdateWardDto,
  requestingRole: UserRole,
  locationId: number,
) {
  await getWardById(id, requestingRole, locationId);
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];
  if (dto.name       !== undefined) { fields.push('name = ?');       params.push(dto.name); }
  if (dto.type       !== undefined) { fields.push('type = ?');       params.push(dto.type); }
  if (dto.total_beds !== undefined) { fields.push('total_beds = ?'); params.push(dto.total_beds); }
  if (!fields.length) throw ApiError.unprocessable('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE wards SET ${fields.join(', ')} WHERE id = ?`, params);
  return getWardById(id, requestingRole, locationId);
}

export async function toggleWardActive(
  id: number,
  active: boolean,
  requestingRole: UserRole,
  locationId: number,
) {
  await getWardById(id, requestingRole, locationId);
  await pool.execute('UPDATE wards SET is_active = ? WHERE id = ?', [active ? 1 : 0, id]);
  return getWardById(id, requestingRole, locationId);
}

// ── Beds ───────────────────────────────────────────────────────────────────

export async function listBeds(wardId: number, requestingRole: UserRole, locationId: number) {
  await getWardById(wardId, requestingRole, locationId);
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${BED_SELECT} WHERE b.ward_id = ? ORDER BY b.bed_number ASC`,
    [wardId],
  );
  return rows;
}

export async function getBedById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${BED_SELECT} WHERE b.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Bed');
  return rows[0];
}

export async function createBed(
  wardId: number,
  dto: CreateBedDto,
  requestingRole: UserRole,
  locationId: number,
) {
  const ward = await getWardById(wardId, requestingRole, locationId);

  const [[existing]] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM beds WHERE ward_id = ? AND bed_number = ?',
    [wardId, dto.bed_number],
  );
  if (existing) throw ApiError.conflict(`Bed '${dto.bed_number}' already exists in this ward`);

  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO beds (ward_id, location_id, bed_number, notes) VALUES (?, ?, ?, ?)',
    [wardId, ward.location_id, dto.bed_number, dto.notes ?? null],
  );
  return getBedById(result.insertId);
}

export async function updateBedStatus(id: number, dto: UpdateBedStatusDto) {
  const bed = await getBedById(id);
  if (dto.status === 'Available' && bed.current_admission_id) {
    throw ApiError.conflict('Release bed from admission before marking Available');
  }
  const params: (string | number | boolean | null)[] = [dto.status];
  const fields = ['status = ?'];
  if (dto.notes !== undefined) { fields.push('notes = ?'); params.push(dto.notes); }
  params.push(id);
  await pool.execute(`UPDATE beds SET ${fields.join(', ')} WHERE id = ?`, params);
  return getBedById(id);
}

export async function assignBed(id: number, dto: AssignBedDto) {
  const bed = await getBedById(id);
  if (bed.status !== 'Available') {
    throw ApiError.conflict(`Bed is currently ${bed.status}`);
  }
  // Verify admission exists
  const [[adm]] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM admissions WHERE id = ?',
    [dto.admission_id],
  );
  if (!adm) throw ApiError.notFound('Admission');

  await pool.execute(
    `UPDATE beds SET status = 'Occupied', current_admission_id = ? WHERE id = ?`,
    [dto.admission_id, id],
  );
  return getBedById(id);
}

export async function releaseBed(id: number) {
  const bed = await getBedById(id);
  if (!bed.current_admission_id) {
    throw ApiError.conflict('Bed is not currently occupied');
  }
  await pool.execute(
    `UPDATE beds SET status = 'Available', current_admission_id = NULL WHERE id = ?`,
    [id],
  );
  return getBedById(id);
}
