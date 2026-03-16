import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';

export async function createNotification(opts: {
  userId: number;
  type: string;
  title: string;
  message: string;
  referenceType?: string;
  referenceId?: number;
}): Promise<void> {
  try {
    await pool.execute(
      `INSERT INTO notifications (user_id, type, title, message, reference_type, reference_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [opts.userId, opts.type, opts.title, opts.message, opts.referenceType ?? null, opts.referenceId ?? null],
    );
  } catch (err) {
    // Never let notification failure break the parent operation
    console.error('[Notification] Failed to create notification:', err);
  }
}

export async function listNotifications(
  userId: number,
  query: { page?: string; limit?: string; unread_only?: string },
) {
  const { page, limit, offset, limitSql } = getPaginationParams({ page: query.page, limit: query.limit });
  const conditions = ['n.user_id = ?'];
  const params: (string | number | boolean | null)[] = [userId];

  if (query.unread_only === 'true') {
    conditions.push('n.is_read = 0');
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [[countRow]] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM notifications n ${where}`,
    params,
  );
  const total = (countRow as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT * FROM notifications n ${where} ORDER BY n.created_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getUnreadCount(userId: number): Promise<number> {
  const [[row]] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
    [userId],
  );
  return (row as RowDataPacket).count as number;
}

export async function markAsRead(id: number, userId: number) {
  const [[row]] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM notifications WHERE id = ? AND user_id = ?',
    [id, userId],
  );
  if (!row) throw ApiError.notFound('Notification');
  await pool.execute('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
}

export async function markAllRead(userId: number) {
  await pool.execute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
}
