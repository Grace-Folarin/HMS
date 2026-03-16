import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool } from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import { getPaginationParams, buildPaginationMeta } from '../../utils/paginate';
import { UserRole } from '../../types/roles';
import { CreateLabOrderDto, AddLabResultDto } from './lab.validation';
import { createAppointmentBill } from '../billing/billing.service';
import { createNotification } from '../notifications/notifications.service';

const LAB_SELECT = `
  SELECT lo.*,
         CONCAT(p.first_name,   ' ', p.last_name)  AS patient_name,  p.mrn,
         CONCAT(doc.first_name, ' ', doc.last_name) AS ordered_by_name,
         lr.result_value, lr.reference_range, lr.unit, lr.interpretation,
         lr.notes AS result_notes, lr.result_date,
         CONCAT(tech.first_name, ' ', tech.last_name) AS processed_by_name
  FROM lab_orders lo
  JOIN patients p   ON p.id   = lo.patient_id
  JOIN users doc    ON doc.id = lo.ordered_by
  LEFT JOIN lab_results lr   ON lr.lab_order_id = lo.id
  LEFT JOIN users tech       ON tech.id         = lr.processed_by
`;

export async function listLabOrders(
  query: { page?: string; limit?: string; status?: string; admission_id?: string; appointment_id?: string },
  requestingRole: UserRole,
  locationId: number,
) {
  const { page, limit, limitSql } = getPaginationParams(query);
  const params: (string | number | boolean | null)[] = [];
  const conditions: string[] = [];

  if (requestingRole !== 'SuperAdmin') {
    conditions.push('lo.location_id = ?');
    params.push(locationId);
  }
  if (query.status) {
    conditions.push('lo.status = ?');
    params.push(query.status);
  }
  if (query.admission_id) {
    conditions.push('lo.admission_id = ?');
    params.push(Number(query.admission_id));
  }
  if (query.appointment_id) {
    conditions.push('lo.appointment_id = ?');
    params.push(Number(query.appointment_id));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM lab_orders lo ${where}`,
    params,
  );
  const total = (countRows[0] as RowDataPacket).total as number;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${LAB_SELECT} ${where} ORDER BY lo.created_at DESC ${limitSql}`,
    params,
  );

  return { rows, meta: buildPaginationMeta(total, page, limit) };
}

export async function getLabOrderById(id: number, requestingRole: UserRole, locationId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `${LAB_SELECT} WHERE lo.id = ? LIMIT 1`,
    [id],
  );
  if (!rows.length) throw ApiError.notFound('Lab order');
  const order = rows[0];
  if (requestingRole !== 'SuperAdmin' && order.location_id !== locationId) {
    throw ApiError.forbidden();
  }
  return order;
}

export async function createLabOrder(
  dto: CreateLabOrderDto,
  doctorId: number,
  locationId: number,
) {
  let patientId: number;
  let effectiveLocationId: number;

  if (dto.appointment_id) {
    // Outpatient flow
    const [apptRows] = await pool.execute<RowDataPacket[]>(
      'SELECT patient_id, location_id FROM appointments WHERE id = ? LIMIT 1',
      [dto.appointment_id],
    );
    if (!apptRows.length) throw ApiError.notFound('Appointment');
    patientId           = (apptRows[0] as RowDataPacket).patient_id  as number;
    effectiveLocationId = (apptRows[0] as RowDataPacket).location_id as number;
  } else {
    // Inpatient flow
    const [admRows] = await pool.execute<RowDataPacket[]>(
      'SELECT patient_id, location_id FROM admissions WHERE id = ? LIMIT 1',
      [dto.admission_id],
    );
    if (!admRows.length) throw ApiError.notFound('Admission');
    patientId           = (admRows[0] as RowDataPacket).patient_id  as number;
    effectiveLocationId = (admRows[0] as RowDataPacket).location_id as number;
    if (locationId && effectiveLocationId !== locationId) throw ApiError.forbidden();
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO lab_orders
       (admission_id, appointment_id, patient_id, location_id, ordered_by, test_name, test_code,
        category, priority, clinical_notes, price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dto.admission_id    || null,
      dto.appointment_id  || null,
      patientId,
      effectiveLocationId,
      doctorId,
      dto.test_name,
      dto.test_code || null,
      dto.category  || null,
      dto.priority,
      dto.clinical_notes || null,
      dto.price,
    ],
  );

  const order = await getLabOrderById(result.insertId, 'SuperAdmin', 0);

  // For outpatient: create an appointment bill and notify lab techs
  if (dto.appointment_id && dto.price > 0) {
    await createAppointmentBill(
      {
        appointment_id: dto.appointment_id,
        patient_id:     patientId,
        location_id:    effectiveLocationId,
        bill_type:      'Lab',
        reference_id:   result.insertId,
        description:    `Lab Test: ${dto.test_name}${dto.category ? ' (' + dto.category + ')' : ''}`,
        unit_amount:    dto.price,
        quantity:       1,
        total_amount:   dto.price,
      },
      doctorId,
    );
  }

  if (dto.appointment_id) {
    // Notify all LabTechnicians at the location
    const [techs] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE role = 'LabTechnician' AND location_id = ? AND is_active = 1`,
      [effectiveLocationId],
    );
    for (const tech of techs) {
      await createNotification({
        userId:        tech.id as number,
        type:          'lab_order_created',
        title:         'New Lab Order',
        message:       `New lab order: ${dto.test_name} for ${order.patient_name}`,
        referenceType: 'lab_order',
        referenceId:   result.insertId,
      });
    }
  }

  return order;
}

export async function addLabResult(
  labOrderId: number,
  dto: AddLabResultDto,
  technicianId: number,
  requestingRole: UserRole,
  locationId: number,
) {
  const order = await getLabOrderById(labOrderId, requestingRole, locationId);
  if (order.status === 'Cancelled') throw ApiError.conflict('Cannot add result to a cancelled order');
  if (order.status === 'Completed') throw ApiError.conflict('Result already recorded for this order');

  await pool.execute(
    `INSERT INTO lab_results
       (lab_order_id, processed_by, result_value, reference_range, unit, interpretation, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      labOrderId,
      technicianId,
      dto.result_value,
      dto.reference_range || null,
      dto.unit            || null,
      dto.interpretation  || null,
      dto.notes           || null,
    ],
  );
  await pool.execute(
    `UPDATE lab_orders SET status = 'Completed' WHERE id = ?`,
    [labOrderId],
  );

  // Notify the patient if linked to an appointment
  if (order.appointment_id) {
    const [apptRows] = await pool.execute<RowDataPacket[]>(
      `SELECT p.user_id AS patient_user_id
       FROM appointments ap JOIN patients p ON p.id = ap.patient_id
       WHERE ap.id = ? LIMIT 1`,
      [order.appointment_id],
    );
    if (apptRows.length && apptRows[0].patient_user_id) {
      await createNotification({
        userId:        apptRows[0].patient_user_id as number,
        type:          'lab_result_ready',
        title:         'Lab Results Ready',
        message:       `Your lab results for ${order.test_name} are ready. View your appointment for details.`,
        referenceType: 'appointment',
        referenceId:   order.appointment_id as number,
      });
    }
  }

  return getLabOrderById(labOrderId, 'SuperAdmin', 0);
}

export async function getLabOrdersByAppointment(
  apptId: number,
  requestingRole: UserRole,
  locationId: number,
  userId?: number,
) {
  // Verify appointment access
  const [apptRows] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.location_id, p.user_id AS patient_user_id
     FROM appointments ap JOIN patients p ON p.id = ap.patient_id
     WHERE ap.id = ? LIMIT 1`,
    [apptId],
  );
  if (!apptRows.length) throw ApiError.notFound('Appointment');
  const appt = apptRows[0] as RowDataPacket;

  if (requestingRole === 'Patient') {
    if (appt.patient_user_id !== userId) throw ApiError.forbidden();
  } else if (requestingRole !== 'SuperAdmin' && appt.location_id !== locationId) {
    throw ApiError.forbidden();
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `${LAB_SELECT} WHERE lo.appointment_id = ? ORDER BY lo.created_at ASC`,
    [apptId],
  );
  return rows;
}

export async function updateLabOrderStatus(
  id: number,
  status: 'In Progress' | 'Cancelled',
  requestingRole: UserRole,
  locationId: number,
) {
  const order = await getLabOrderById(id, requestingRole, locationId);
  if (order.status === 'Completed') throw ApiError.conflict('Cannot modify a completed order');
  if (order.status === 'Cancelled') throw ApiError.conflict('Order is already cancelled');
  await pool.execute(`UPDATE lab_orders SET status = ? WHERE id = ?`, [status, id]);
  return getLabOrderById(id, 'SuperAdmin', 0);
}
