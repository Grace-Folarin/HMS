import bcrypt from 'bcryptjs';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { config } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { CreateUserDto, UpdateUserDto } from './users.validation';

const USER_SELECT = `
  SELECT u.id, u.location_id, u.employee_id, u.first_name, u.last_name,
         u.email, u.phone, u.role, u.is_active, u.last_login, u.created_at,
         u.hmo_entitled, u.salary_deduction,
         l.name AS location_name
  FROM users u
  JOIN locations l ON l.id = u.location_id
`;

export async function listUsers(
  query: { page?: string; limit?: string; role?: string; locationId?: number | null },
  requestingRole: UserRole,
  requestingLocationId: number,
) {
  const { page, limit, offset: _offset, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (requestingRole !== 'SuperAdmin') {
    conditions.push('u.location_id = ?');
    params.push(requestingLocationId);
  } else if (query.locationId) {
    conditions.push('u.location_id = ?');
    params.push(query.locationId);
  }

  if (query.role) {
    conditions.push('u.role = ?');
    params.push(query.role);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM users u ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${USER_SELECT} ${where} ORDER BY u.created_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getUserById(id: number, requestingRole: UserRole, requestingLocationId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${USER_SELECT} WHERE u.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('User');
  const user = rows[0];
  if (requestingRole !== 'SuperAdmin' && user.location_id !== requestingLocationId) {
    throw ApiError.forbidden();
  }
  return user;
}

export async function createUser(dto: CreateUserDto) {
  const passwordHash = await bcrypt.hash(dto.password, config.bcryptRounds);
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO users (location_id, employee_id, first_name, last_name, email, phone, password_hash, role)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.locationId,
      dto.employeeId || null,
      dto.firstName,
      dto.lastName,
      dto.email,
      dto.phone || null,
      passwordHash,
      dto.role,
    ],
  );
  return getUserById(result.insertId, 'SuperAdmin', 0);
}

export async function updateUser(
  id: number,
  dto: UpdateUserDto,
  requestingRole: UserRole,
  requestingLocationId: number,
) {
  await getUserById(id, requestingRole, requestingLocationId);
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];

  if (dto.firstName !== undefined) { fields.push('first_name = ?'); params.push(dto.firstName); }
  if (dto.lastName !== undefined) { fields.push('last_name = ?'); params.push(dto.lastName); }
  if (dto.phone !== undefined) { fields.push('phone = ?'); params.push(dto.phone); }
  if (dto.isActive !== undefined) { fields.push('is_active = ?'); params.push(dto.isActive ? 1 : 0); }

  if (!fields.length) throw ApiError.badRequest('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
  return getUserById(id, requestingRole, requestingLocationId);
}

export async function deactivateUser(
  id: number,
  requestingRole: UserRole,
  requestingLocationId: number,
) {
  await getUserById(id, requestingRole, requestingLocationId);
  await pool.execute('UPDATE users SET is_active = 0 WHERE id = ?', [id]);
}

export async function getUsersByRole(role: UserRole, locationId: number, requestingRole: UserRole) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, first_name, last_name, email, employee_id, location_id
     FROM users
     WHERE role = ? AND is_active = 1 ${requestingRole !== 'SuperAdmin' ? 'AND location_id = ?' : ''}
     ORDER BY first_name`,
    requestingRole !== 'SuperAdmin' ? [role, locationId] : [role],
  );
  return rows;
}
