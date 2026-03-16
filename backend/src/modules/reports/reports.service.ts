import { RowDataPacket } from 'mysql2';
import { pool } from '../../config/database';

interface ReportParams {
  from: string;
  to: string;
  locationId: number;
  isSuperAdmin: boolean;
}

// ── Overview report ───────────────────────────────────────────────────────────

export async function getOverviewReport(params: ReportParams) {
  const locArg = params.isSuperAdmin ? [] : [params.locationId];
  const locCond = params.isSuperAdmin ? '' : 'AND location_id = ?';

  const q = async (sql: string, args: (string | number)[]) => {
    const [rows] = await pool.execute<RowDataPacket[]>(sql, args);
    return (rows[0] as RowDataPacket);
  };

  const [totalPatients, newPatients, totalAdmissions, activeAdmissions, dischargedToday,
         pendingPrescriptions, pendingLabOrders, totalAppointments] = await Promise.all([
    q(`SELECT COUNT(*) AS v FROM patients WHERE is_active = 1 ${locCond}`, locArg),
    q(`SELECT COUNT(*) AS v FROM patients WHERE is_active = 1 AND DATE(created_at) BETWEEN ? AND ? ${locCond}`, [params.from, params.to, ...locArg]),
    q(`SELECT COUNT(*) AS v FROM admissions WHERE DATE(admitted_at) BETWEEN ? AND ? ${locCond}`, [params.from, params.to, ...locArg]),
    q(`SELECT COUNT(*) AS v FROM admissions WHERE status = 'Active' ${locCond}`, locArg),
    q(`SELECT COUNT(*) AS v FROM admissions WHERE status = 'Discharged' AND DATE(discharged_at) BETWEEN ? AND ? ${locCond}`, [params.from, params.to, ...locArg]),
    q(`SELECT COUNT(*) AS v FROM prescriptions rx JOIN admissions a ON a.id = rx.admission_id WHERE rx.status = 'Pending' ${params.isSuperAdmin ? '' : 'AND a.location_id = ?'}`, locArg),
    q(`SELECT COUNT(*) AS v FROM lab_orders WHERE status IN ('Pending','In Progress') ${locCond}`, locArg),
    q(`SELECT COUNT(*) AS v FROM appointments WHERE DATE(appointment_date) BETWEEN ? AND ? ${locCond}`, [params.from, params.to, ...locArg]),
  ]);

  return {
    total_patients:        totalPatients.v,
    new_patients:          newPatients.v,
    total_admissions:      totalAdmissions.v,
    active_admissions:     activeAdmissions.v,
    discharged:            dischargedToday.v,
    pending_prescriptions: pendingPrescriptions.v,
    pending_lab_orders:    pendingLabOrders.v,
    total_appointments:    totalAppointments.v,
  };
}

// ── Revenue report ────────────────────────────────────────────────────────────

export async function getRevenueReport(params: ReportParams) {
  const locCond = params.isSuperAdmin ? '' : 'AND location_id = ?';
  const locArg  = params.isSuperAdmin ? [] : [params.locationId];

  // Summary totals (both tables combined)
  const combinedView = `
    SELECT total_amount, amount_paid, payment_status, location_id, created_at
    FROM billing
    UNION ALL
    SELECT total_amount, amount_paid, payment_status, location_id, created_at
    FROM appointment_bills
  `;

  const [summary] = await pool.execute<RowDataPacket[]>(
    `SELECT
       COUNT(*)                                      AS total_invoices,
       COALESCE(SUM(total_amount), 0)                AS total_billed,
       COALESCE(SUM(amount_paid),  0)                AS total_collected,
       COALESCE(SUM(total_amount - amount_paid), 0)  AS total_outstanding,
       SUM(CASE WHEN payment_status IN ('Paid')    THEN 1 ELSE 0 END) AS paid_count,
       SUM(CASE WHEN payment_status = 'Partial'    THEN 1 ELSE 0 END) AS partial_count,
       SUM(CASE WHEN payment_status IN ('Unpaid','Pending') THEN 1 ELSE 0 END) AS unpaid_count,
       SUM(CASE WHEN payment_status = 'Waived'     THEN 1 ELSE 0 END) AS waived_count
     FROM (${combinedView}) b
     WHERE DATE(created_at) BETWEEN ? AND ? ${locCond}`,
    [params.from, params.to, ...locArg],
  );

  // Detailed inpatient billing rows
  const [inpatientRows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       b.invoice_number                                AS ref_number,
       'Inpatient'                                     AS bill_type,
       CONCAT(p.first_name, ' ', p.last_name)         AS patient_name,
       p.mrn,
       CONCAT(gb.first_name, ' ', gb.last_name)       AS generated_by_name,
       b.total_amount,
       b.amount_paid,
       (b.total_amount - b.amount_paid)               AS outstanding,
       b.payment_status,
       b.payment_method,
       b.payment_date,
       b.created_at
     FROM billing b
     JOIN patients p  ON p.id  = b.patient_id
     JOIN users    gb ON gb.id = b.generated_by
     WHERE DATE(b.created_at) BETWEEN ? AND ? ${locCond}
     ORDER BY b.created_at DESC
     LIMIT 500`,
    [params.from, params.to, ...locArg],
  );

  // Detailed outpatient billing rows
  const [outpatientRows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       ab.bill_number                                  AS ref_number,
       CONCAT('Outpatient - ', ab.bill_type)           AS bill_type,
       CONCAT(p.first_name, ' ', p.last_name)         AS patient_name,
       p.mrn,
       CONCAT(gb.first_name, ' ', gb.last_name)       AS generated_by_name,
       ab.total_amount,
       ab.amount_paid,
       (ab.total_amount - ab.amount_paid)             AS outstanding,
       ab.payment_status,
       ab.payment_method,
       ab.payment_date,
       ab.created_at
     FROM appointment_bills ab
     JOIN patients p  ON p.id  = ab.patient_id
     JOIN users    gb ON gb.id = ab.generated_by
     WHERE DATE(ab.created_at) BETWEEN ? AND ? ${locCond}
     ORDER BY ab.created_at DESC
     LIMIT 500`,
    [params.from, params.to, ...locArg],
  );

  // Merge and sort by created_at descending
  const transactions = [...inpatientRows, ...outpatientRows].sort(
    (a, b) => new Date(b.created_at as string).getTime() - new Date(a.created_at as string).getTime(),
  );

  return { summary: summary[0], transactions };
}

// ── Admissions report ─────────────────────────────────────────────────────────

export async function getAdmissionsReport(params: ReportParams) {
  const locCond = params.isSuperAdmin ? '' : 'AND a.location_id = ?';
  const locArg  = params.isSuperAdmin ? [] : [params.locationId];

  const [avgLos] = await pool.execute<RowDataPacket[]>(
    `SELECT AVG(TIMESTAMPDIFF(HOUR, admitted_at, discharged_at)) AS avg_los_hours
     FROM admissions a
     WHERE status = 'Discharged' AND DATE(admitted_at) BETWEEN ? AND ? ${locCond}`,
    [params.from, params.to, ...locArg],
  );

  const [records] = await pool.execute<RowDataPacket[]>(
    `SELECT
       a.admission_number,
       CONCAT(p.first_name, ' ',  p.last_name)         AS patient_name,
       p.mrn,
       CONCAT(ab.first_name, ' ', ab.last_name)        AS admitted_by_name,
       COALESCE(CONCAT(dr.first_name, ' ', dr.last_name), '—') AS doctor_name,
       a.triage_level,
       COALESCE(a.ward, '—')                           AS ward,
       COALESCE(a.bed_number, '—')                     AS bed_number,
       a.status,
       a.admitted_at,
       a.discharged_at,
       CASE
         WHEN a.discharged_at IS NOT NULL
         THEN TIMESTAMPDIFF(HOUR, a.admitted_at, a.discharged_at)
         ELSE NULL
       END                                              AS los_hours
     FROM admissions a
     JOIN patients p  ON p.id  = a.patient_id
     JOIN users    ab ON ab.id = a.admitted_by
     LEFT JOIN users dr ON dr.id = a.attending_doctor_id
     WHERE DATE(a.admitted_at) BETWEEN ? AND ? ${locCond}
     ORDER BY a.admitted_at DESC
     LIMIT 500`,
    [params.from, params.to, ...locArg],
  );

  return {
    avg_los_hours: Number((avgLos[0] as RowDataPacket).avg_los_hours ?? 0),
    records,
  };
}

// ── Lab report ────────────────────────────────────────────────────────────────

export async function getLabReport(params: ReportParams) {
  const locCond = params.isSuperAdmin ? '' : 'AND lo.location_id = ?';
  const locArg  = params.isSuperAdmin ? [] : [params.locationId];

  const [turnaround] = await pool.execute<RowDataPacket[]>(
    `SELECT AVG(TIMESTAMPDIFF(MINUTE, lo.created_at, lr.result_date)) AS avg_turnaround_minutes
     FROM lab_orders lo
     JOIN lab_results lr ON lr.lab_order_id = lo.id
     WHERE DATE(lo.created_at) BETWEEN ? AND ? ${locCond}`,
    [params.from, params.to, ...locArg],
  );

  const [records] = await pool.execute<RowDataPacket[]>(
    `SELECT
       lo.id,
       lo.test_name,
       COALESCE(lo.category, '—')                      AS category,
       lo.priority,
       lo.status,
       CONCAT(p.first_name, ' ', p.last_name)          AS patient_name,
       p.mrn,
       CONCAT(dr.first_name, ' ', dr.last_name)        AS ordered_by_name,
       lo.created_at
     FROM lab_orders lo
     JOIN patients p  ON p.id  = lo.patient_id
     JOIN users    dr ON dr.id = lo.ordered_by
     WHERE DATE(lo.created_at) BETWEEN ? AND ? ${locCond}
     ORDER BY lo.created_at DESC
     LIMIT 500`,
    [params.from, params.to, ...locArg],
  );

  return {
    avg_turnaround_minutes: Number((turnaround[0] as RowDataPacket).avg_turnaround_minutes ?? 0),
    records,
  };
}

// ── Medications report ─────────────────────────────────────────────────────────

export async function getMedicationsReport(params: ReportParams) {
  const locJoin = params.isSuperAdmin
    ? ''
    : 'AND (COALESCE(a.location_id, ap.location_id) = ?)';
  const locArg = params.isSuperAdmin ? [] : [params.locationId];

  // Period summary
  const [summary] = await pool.execute<RowDataPacket[]>(
    `SELECT
       COUNT(*)  AS total_prescriptions,
       SUM(CASE WHEN p.status = 'Dispensed' THEN 1 ELSE 0 END) AS dispensed,
       SUM(CASE WHEN p.status = 'Pending'   THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN p.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled
     FROM prescriptions p
     LEFT JOIN admissions    a  ON a.id  = p.admission_id
     LEFT JOIN appointments  ap ON ap.id = p.appointment_id
     WHERE DATE(p.created_at) BETWEEN ? AND ? ${locJoin}`,
    [params.from, params.to, ...locArg],
  );

  // Detailed prescription rows
  const [records] = await pool.execute<RowDataPacket[]>(
    `SELECT
       p.id,
       CONCAT(pt.first_name, ' ', pt.last_name)         AS patient_name,
       pt.mrn,
       m.name                                            AS medication_name,
       m.dosage_form,
       m.strength,
       p.dosage,
       p.route,
       p.quantity,
       p.status,
       CONCAT(dr.first_name, ' ', dr.last_name)         AS prescribed_by_name,
       COALESCE(CONCAT(ph.first_name, ' ', ph.last_name), '—') AS dispensed_by_name,
       p.created_at                                      AS prescribed_at,
       p.dispensed_at
     FROM prescriptions p
     JOIN patients    pt ON pt.id = p.patient_id
     JOIN users       dr ON dr.id = p.doctor_id
     JOIN medications m  ON m.id  = p.medication_id
     LEFT JOIN users  ph ON ph.id = p.dispensed_by
     LEFT JOIN admissions    a  ON a.id  = p.admission_id
     LEFT JOIN appointments  ap ON ap.id = p.appointment_id
     WHERE DATE(p.created_at) BETWEEN ? AND ? ${locJoin}
     ORDER BY p.created_at DESC
     LIMIT 500`,
    [params.from, params.to, ...locArg],
  );

  // Current low-stock medications (always current snapshot)
  const [lowStock] = await pool.execute<RowDataPacket[]>(
    `SELECT name, generic_name, dosage_form, strength,
            stock_qty AS stock_quantity, unit_price AS price_per_unit
     FROM medications
     WHERE stock_qty <= 10 AND is_active = 1
     ORDER BY stock_qty ASC`,
    [],
  );

  return { summary: summary[0], records, low_stock: lowStock };
}
