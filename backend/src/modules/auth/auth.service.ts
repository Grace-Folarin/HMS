import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2';
import { pool } from '../../config/database';
import { config } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../../types/roles';

interface UserRow extends RowDataPacket {
  id: number;
  location_id: number;
  first_name: string;
  last_name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: number;
  employee_id: string | null;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

function signAccessToken(userId: number, role: UserRole, locationId: number, email: string): string {
  return jwt.sign({ userId, role, locationId, email }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  } as jwt.SignOptions);
}

function signRefreshToken(userId: number): string {
  return jwt.sign({ userId }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
  } as jwt.SignOptions);
}

export async function loginService(email: string, password: string): Promise<{
  user: Omit<UserRow, 'password_hash'>;
  tokens: TokenPair;
}> {
  const [rows] = await pool.execute<UserRow[]>(
    `SELECT id, location_id, first_name, last_name, email, password_hash, role, is_active, employee_id
     FROM users WHERE email = ? LIMIT 1`,
    [email],
  );

  if (!rows.length) throw ApiError.unauthorized('Invalid email or password');
  const user = rows[0];
  if (!user.is_active) throw ApiError.unauthorized('Account is deactivated');

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) throw ApiError.unauthorized('Invalid email or password');

  const accessToken = signAccessToken(user.id, user.role, user.location_id, user.email);
  const refreshToken = signRefreshToken(user.id);
  const refreshHash = await bcrypt.hash(refreshToken, 10);

  await pool.execute(
    'UPDATE users SET refresh_token = ?, last_login = NOW() WHERE id = ?',
    [refreshHash, user.id],
  );

  const { password_hash: _, ...safeUser } = user;
  return { user: safeUser, tokens: { accessToken, refreshToken } };
}

export async function refreshTokenService(token: string): Promise<{ accessToken: string }> {
  interface RefreshPayload { userId: number }
  let payload: RefreshPayload;
  try {
    payload = jwt.verify(token, config.jwt.refreshSecret) as RefreshPayload;
  } catch {
    throw ApiError.unauthorized('Invalid refresh token');
  }

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, role, location_id, email, refresh_token, is_active FROM users WHERE id = ? LIMIT 1',
    [payload.userId],
  );

  if (!rows.length || !rows[0].is_active) throw ApiError.unauthorized('User not found');
  const user = rows[0];

  const valid = user.refresh_token ? await bcrypt.compare(token, user.refresh_token) : false;
  if (!valid) throw ApiError.unauthorized('Refresh token mismatch');

  const accessToken = signAccessToken(user.id, user.role, user.location_id, user.email);
  return { accessToken };
}

export async function logoutService(userId: number): Promise<void> {
  await pool.execute('UPDATE users SET refresh_token = NULL WHERE id = ?', [userId]);
}

export async function changePasswordService(
  userId: number,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, password_hash FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  if (!rows.length) throw ApiError.notFound('User');

  const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!valid) throw ApiError.badRequest('Current password is incorrect');

  const newHash = await bcrypt.hash(newPassword, config.bcryptRounds);
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);
}

export async function getMeService(userId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.id, u.location_id, u.employee_id, u.first_name, u.last_name, u.email,
            u.phone, u.role, u.is_active, u.last_login, u.created_at,
            l.name AS location_name, l.code AS location_code
     FROM users u
     JOIN locations l ON l.id = u.location_id
     WHERE u.id = ? LIMIT 1`,
    [userId],
  );
  if (!rows.length) throw ApiError.notFound('User');
  return rows[0];
}
