import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';

export async function listMedications(query: { page?: string; limit?: string; q?: string }) {
  const { page, limit, offset: _offset, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions = ['is_active = 1'];

  if (query.q) {
    conditions.push('(name LIKE ? OR generic_name LIKE ?)');
    const like = `%${query.q}%`;
    params.push(like, like);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM medications ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT *, unit_price AS price_per_unit, stock_qty AS stock_quantity FROM medications ${where} ORDER BY name ${limitSql}`,
    params,
  );
  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getMedicationById(id: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT *, unit_price AS price_per_unit, stock_qty AS stock_quantity FROM medications WHERE id = ? LIMIT 1',
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Medication');
  return rows[0];
}

export async function createMedication(body: {
  name: string;
  genericName?: string;
  category?: string;
  dosageForm: string;
  strength?: string;
  unitPrice: number;
  stockQty?: number;
}) {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO medications (name, generic_name, category, dosage_form, strength, unit_price, stock_qty)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      body.name,
      body.genericName || null,
      body.category || null,
      body.dosageForm,
      body.strength || null,
      body.unitPrice,
      body.stockQty || 0,
    ],
  );
  return getMedicationById(result.insertId);
}

export async function updateMedication(
  id: number,
  body: Partial<{
    name: string;
    genericName: string;
    unitPrice: number;
    stockQty: number;
    isActive: boolean;
  }>,
) {
  await getMedicationById(id);
  const fields: string[] = [];
  const params: (string | number | boolean | null)[] = [];
  if (body.name) { fields.push('name = ?'); params.push(body.name); }
  if (body.genericName !== undefined) { fields.push('generic_name = ?'); params.push(body.genericName); }
  if (body.unitPrice !== undefined) { fields.push('unit_price = ?'); params.push(body.unitPrice); }
  if (body.stockQty !== undefined) { fields.push('stock_qty = ?'); params.push(body.stockQty); }
  if (body.isActive !== undefined) { fields.push('is_active = ?'); params.push(body.isActive ? 1 : 0); }
  if (!fields.length) throw ApiError.badRequest('Nothing to update');
  params.push(id);
  await pool.execute(`UPDATE medications SET ${fields.join(', ')} WHERE id = ?`, params);
  return getMedicationById(id);
}
