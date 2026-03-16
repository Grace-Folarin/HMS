import { pool } from '../../config/database';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import type { RowDataPacket } from 'mysql2';

interface ListAuditOptions {
  page?: string;
  limit?: string;
  action?: string;
  resource?: string;
  user_id?: string;
  status?: string;
  from?: string;
  to?: string;
  locationId: number | null;
  isSuperAdmin: boolean;
}

export async function listAuditLogs(opts: ListAuditOptions) {
  const { page, limit, offset } = getPaginationParams({ page: opts.page, limit: opts.limit });

  const conditions: string[] = [];
  const params: (string | number | boolean | null)[] = [];

  if (!opts.isSuperAdmin && opts.locationId) {
    conditions.push('al.location_id = ?');
    params.push(opts.locationId);
  }

  if (opts.action) {
    conditions.push('al.action LIKE ?');
    params.push(`%${opts.action}%`);
  }

  if (opts.resource) {
    conditions.push('al.resource = ?');
    params.push(opts.resource);
  }

  if (opts.user_id) {
    conditions.push('al.user_id = ?');
    params.push(Number(opts.user_id));
  }

  if (opts.status) {
    conditions.push('al.status = ?');
    params.push(opts.status);
  }

  if (opts.from) {
    conditions.push('al.created_at >= ?');
    params.push(opts.from);
  }

  if (opts.to) {
    conditions.push('al.created_at <= ?');
    params.push(`${opts.to} 23:59:59`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[countRow]] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM audit_logs al ${where}`,
    params,
  );
  const total = (countRow as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       al.id,
       al.action,
       al.resource,
       al.resource_id,
       al.status,
       al.ip_address,
       al.created_at,
       al.user_id,
       u.first_name,
       u.last_name,
       u.role,
       al.location_id,
       l.name AS location_name
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.user_id
     LEFT JOIN locations l ON l.id = al.location_id
     ${where}
     ORDER BY al.created_at DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}
