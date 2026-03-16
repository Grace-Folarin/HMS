import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import type { UserRole } from '../../types/roles';
import type { CreateItemDto, UpdateItemDto, TransactionDto } from './inventory.validation';

const ITEM_SELECT = `
  SELECT i.*,
         l.name AS location_name,
         (i.current_stock <= i.min_stock) AS low_stock
  FROM inventory_items i
  JOIN locations l ON l.id = i.location_id
`;

function locationScope(role: UserRole) { return role !== 'SuperAdmin' && role !== 'Audit'; }

export async function listInventoryItems(
  query: { page?: string; limit?: string; category?: string; low_stock?: string; q?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, offset, limitSql } = getPaginationParams({ page: query.page, limit: query.limit });
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = ['i.is_active = 1'];

  if (locationScope(requestingRole)) {
    conditions.push('i.location_id = ?');
    params.push(locationId);
  }
  if (query.category) {
    conditions.push('i.category = ?');
    params.push(query.category);
  }
  if (query.low_stock === 'true') {
    conditions.push('i.current_stock <= i.min_stock');
  }
  if (query.q) {
    conditions.push('i.name LIKE ?');
    params.push(`%${query.q}%`);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [[countRow]] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM inventory_items i ${where}`,
    params,
  );
  const total = (countRow as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${ITEM_SELECT} ${where} ORDER BY i.name ASC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getItemById(id: number, requestingRole: UserRole, locationId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${ITEM_SELECT} WHERE i.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Inventory item');
  const item = rows[0];
  if (locationScope(requestingRole) && item.location_id !== locationId) throw ApiError.forbidden();
  return item;
}

export async function createItem(dto: CreateItemDto, locationId: number) {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO inventory_items
       (location_id, name, category, unit, current_stock, min_stock, unit_cost, supplier)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      locationId, dto.name, dto.category, dto.unit,
      dto.current_stock, dto.min_stock, dto.unit_cost, dto.supplier ?? null,
    ],
  );
  return getItemById(result.insertId, 'SuperAdmin', 0);
}

export async function updateItem(
  id: number,
  dto: UpdateItemDto,
  requestingRole: UserRole,
  locationId: number,
) {
  await getItemById(id, requestingRole, locationId);
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];
  if (dto.name      !== undefined) { fields.push('name = ?');      params.push(dto.name); }
  if (dto.category  !== undefined) { fields.push('category = ?');  params.push(dto.category); }
  if (dto.unit      !== undefined) { fields.push('unit = ?');      params.push(dto.unit); }
  if (dto.min_stock !== undefined) { fields.push('min_stock = ?'); params.push(dto.min_stock); }
  if (dto.unit_cost !== undefined) { fields.push('unit_cost = ?'); params.push(dto.unit_cost); }
  if (dto.supplier  !== undefined) { fields.push('supplier = ?');  params.push(dto.supplier); }
  if (!fields.length) throw ApiError.unprocessable('No fields to update');
  params.push(id);
  await pool.execute(`UPDATE inventory_items SET ${fields.join(', ')} WHERE id = ?`, params);
  return getItemById(id, requestingRole, locationId);
}

export async function toggleItem(
  id: number,
  requestingRole: UserRole,
  locationId: number,
) {
  const item = await getItemById(id, requestingRole, locationId);
  await pool.execute('UPDATE inventory_items SET is_active = ? WHERE id = ?', [item.is_active ? 0 : 1, id]);
  return getItemById(id, requestingRole, locationId);
}

export async function addTransaction(
  id: number,
  dto: TransactionDto,
  performedBy: number,
  requestingRole: UserRole,
  locationId: number,
) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Lock the row to get current stock
    const [[itemRow]] = await conn.execute<RowDataPacket[]>(
      'SELECT id, location_id, current_stock FROM inventory_items WHERE id = ? FOR UPDATE',
      [id],
    );
    if (!itemRow) { await conn.rollback(); conn.release(); throw ApiError.notFound('Inventory item'); }
    if (locationScope(requestingRole) && itemRow.location_id !== locationId) {
      await conn.rollback(); conn.release(); throw ApiError.forbidden();
    }

    const stockBefore = parseFloat(String(itemRow.current_stock));
    const REDUCING = ['Dispensed','Expired','Returned'];
    let stockAfter: number;

    if (REDUCING.includes(dto.transaction_type)) {
      if (stockBefore < dto.quantity) {
        await conn.rollback();
        conn.release();
        throw ApiError.unprocessable(
          `Insufficient stock. Available: ${stockBefore}, requested: ${dto.quantity}`,
        );
      }
      stockAfter = stockBefore - dto.quantity;
    } else if (dto.transaction_type === 'Adjusted') {
      // Adjusted sets stock to the quantity value (absolute)
      stockAfter = dto.quantity;
    } else {
      // Received
      stockAfter = stockBefore + dto.quantity;
    }

    await conn.execute(
      `INSERT INTO inventory_transactions
         (item_id, location_id, transaction_type, quantity, stock_before, stock_after, reference, notes, performed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, itemRow.location_id, dto.transaction_type,
        dto.transaction_type === 'Adjusted' ? stockAfter - stockBefore : dto.quantity,
        stockBefore, stockAfter,
        dto.reference ?? null, dto.notes ?? null, performedBy,
      ],
    );

    await conn.execute('UPDATE inventory_items SET current_stock = ? WHERE id = ?', [stockAfter, id]);

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return getItemById(id, requestingRole, locationId);
}

export async function listTransactions(
  id: number,
  query: { page?: string; limit?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  await getItemById(id, requestingRole, locationId);
  const { page, limit, offset, limitSql } = getPaginationParams(query);

  const [[countRow]] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS total FROM inventory_transactions WHERE item_id = ?',
    [id],
  );
  const total = (countRow as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT t.*,
            CONCAT(u.first_name, ' ', u.last_name) AS performed_by_name
     FROM inventory_transactions t
     JOIN users u ON u.id = t.performed_by
     WHERE t.item_id = ?
     ORDER BY t.created_at DESC ${limitSql}`,
    [id],
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}
