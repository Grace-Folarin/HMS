import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { pool } from '../config/database';
import { ApiError } from '../utils/ApiError';
import { UserRole } from '../types/roles';
import { RowDataPacket } from 'mysql2';

interface JwtPayload {
  userId: number;
  role: UserRole;
  locationId: number;
  email: string;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw ApiError.unauthorized('No token provided');
    }

    const token = authHeader.split(' ')[1];
    let payload: JwtPayload;

    try {
      payload = jwt.verify(token, config.jwt.secret) as JwtPayload;
    } catch {
      throw ApiError.unauthorized('Invalid or expired token');
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, role, location_id, email, is_active FROM users WHERE id = ? LIMIT 1',
      [payload.userId],
    );

    if (!rows.length || !rows[0].is_active) {
      throw ApiError.unauthorized('Account not found or deactivated');
    }

    req.user = {
      id: rows[0].id as number,
      role: rows[0].role as UserRole,
      locationId: rows[0].location_id as number,
      email: rows[0].email as string,
    };

    next();
  } catch (err) {
    next(err);
  }
}
