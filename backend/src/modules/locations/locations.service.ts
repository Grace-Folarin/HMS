import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { CreateLocationDto, UpdateLocationDto } from './locations.validation';

const LOC_SELECT = `
  SELECT l.*,
         COUNT(DISTINCT u.id)  AS total_staff,
         COUNT(DISTINCT p.id)  AS total_patients
  FROM locations l
  LEFT JOIN users    u ON u.location_id = l.id AND u.is_active = 1
  LEFT JOIN patients p ON p.location_id = l.id AND p.is_active = 1
`;

export async function listLocations(query: { page?: string; limit?: string }) {
  const { page, limit, limitSql } = getPaginationParams(query);

  const [countRows] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS total FROM locations',
    [],
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${LOC_SELECT} GROUP BY l.id ORDER BY l.name ASC ${limitSql}`,
    [],
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getLocationById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${LOC_SELECT} WHERE l.id = ? GROUP BY l.id LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Location');
  return rows[0];
}

export async function createLocation(dto: CreateLocationDto) {
  // Check unique code
  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM locations WHERE code = ? LIMIT 1',
    [dto.code],
  );
  if ((existing as RowDataPacket[]).length) throw ApiError.conflict(`Location code '${dto.code}' already exists`);

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO locations (name, code, address, city, state, country, phone, email)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.name,
      dto.code,
      dto.address  || null,
      dto.city     || null,
      dto.state    || null,
      dto.country,
      dto.phone    || null,
      dto.email    || null,
    ],
  );
  return getLocationById(result.insertId);
}

export async function updateLocation(id: number, dto: UpdateLocationDto) {
  await getLocationById(id);
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];

  if (dto.name    !== undefined) { fields.push('name = ?');    params.push(dto.name); }
  if (dto.address !== undefined) { fields.push('address = ?'); params.push(dto.address); }
  if (dto.city    !== undefined) { fields.push('city = ?');    params.push(dto.city); }
  if (dto.state   !== undefined) { fields.push('state = ?');   params.push(dto.state); }
  if (dto.country !== undefined) { fields.push('country = ?'); params.push(dto.country); }
  if (dto.phone   !== undefined) { fields.push('phone = ?');   params.push(dto.phone); }
  if (dto.email   !== undefined) { fields.push('email = ?');   params.push(dto.email || null); }

  if (!fields.length) throw ApiError.unprocessable('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE locations SET ${fields.join(', ')} WHERE id = ?`, params);
  return getLocationById(id);
}

export async function toggleLocationActive(id: number, isActive: boolean) {
  await getLocationById(id);
  await pool.execute('UPDATE locations SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  return getLocationById(id);
}
