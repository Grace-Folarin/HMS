import { RowDataPacket } from 'mysql2';
import { pool } from '../../config/database';
import { UserRole } from '../../types/roles';

async function countQuery(sql: string, params: (string | number | boolean | null)[] = []): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
  return Number((rows[0] as RowDataPacket).total ?? 0);
}

async function sumQuery(sql: string, params: (string | number | boolean | null)[] = []): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
  return Number((rows[0] as RowDataPacket).total ?? 0);
}

/**
 * Returns a flat DashboardStats object matching the frontend type.
 * Scope is narrowed by locationId (when truthy) for location-specific roles.
 */
export async function getDashboardByRole(
  role: UserRole,
  userId: number,
  locationId: number,
) {
  const hasLocation = !!locationId;

  // ── Patient counts ─────────────────────────────────────────────────────────
  const total_patients = await countQuery(
    hasLocation
      ? 'SELECT COUNT(*) AS total FROM patients WHERE is_active = 1 AND location_id = ?'
      : 'SELECT COUNT(*) AS total FROM patients WHERE is_active = 1',
    hasLocation ? [locationId] : [],
  );

  // ── Active admissions ──────────────────────────────────────────────────────
  const active_admissions = await countQuery(
    hasLocation
      ? "SELECT COUNT(*) AS total FROM admissions WHERE status = 'Admitted' AND location_id = ?"
      : "SELECT COUNT(*) AS total FROM admissions WHERE status = 'Admitted'",
    hasLocation ? [locationId] : [],
  );

  // ── Discharged today ───────────────────────────────────────────────────────
  const discharged_today = await countQuery(
    hasLocation
      ? "SELECT COUNT(*) AS total FROM admissions WHERE status = 'Discharged' AND DATE(discharged_at) = CURDATE() AND location_id = ?"
      : "SELECT COUNT(*) AS total FROM admissions WHERE status = 'Discharged' AND DATE(discharged_at) = CURDATE()",
    hasLocation ? [locationId] : [],
  );

  // ── Pending prescriptions ──────────────────────────────────────────────────
  const pending_prescriptions = await countQuery(
    hasLocation
      ? `SELECT COUNT(*) AS total FROM prescriptions rx
         JOIN admissions a ON a.id = rx.admission_id
         WHERE rx.status = 'Pending' AND a.location_id = ?`
      : "SELECT COUNT(*) AS total FROM prescriptions WHERE status = 'Pending'",
    hasLocation ? [locationId] : [],
  );

  // ── Unpaid invoices ────────────────────────────────────────────────────────
  const unpaid_invoices = await countQuery(
    hasLocation
      ? `SELECT COUNT(*) AS total FROM billing b
         JOIN admissions a ON a.id = b.admission_id
         WHERE b.payment_status = 'Unpaid' AND a.location_id = ?`
      : "SELECT COUNT(*) AS total FROM billing WHERE payment_status = 'Unpaid'",
    hasLocation ? [locationId] : [],
  );

  // ── Revenue today ──────────────────────────────────────────────────────────
  const total_revenue_today = await sumQuery(
    hasLocation
      ? `SELECT COALESCE(SUM(b.amount_paid), 0) AS total FROM billing b
         JOIN admissions a ON a.id = b.admission_id
         WHERE DATE(b.updated_at) = CURDATE() AND a.location_id = ?`
      : `SELECT COALESCE(SUM(amount_paid), 0) AS total FROM billing
         WHERE DATE(updated_at) = CURDATE()`,
    hasLocation ? [locationId] : [],
  );

  // ── Admissions by triage ───────────────────────────────────────────────────
  const [triageRows] = await pool.execute<RowDataPacket[]>(
    hasLocation
      ? `SELECT triage_level, COUNT(*) AS cnt FROM admissions
         WHERE status = 'Admitted' AND triage_level IS NOT NULL AND location_id = ?
         GROUP BY triage_level`
      : `SELECT triage_level, COUNT(*) AS cnt FROM admissions
         WHERE status = 'Admitted' AND triage_level IS NOT NULL
         GROUP BY triage_level`,
    hasLocation ? [locationId] : [],
  );

  const admissions_by_triage: Record<string, number> = {};
  for (const row of triageRows) {
    admissions_by_triage[row.triage_level as string] = Number(row.cnt);
  }

  // ── Recent admissions ──────────────────────────────────────────────────────
  const [recentRows] = await pool.execute<RowDataPacket[]>(
    hasLocation
      ? `SELECT a.id, a.patient_id, a.location_id, a.attending_doctor_id,
                a.ward, a.bed_number, a.triage_level, a.chief_complaint,
                a.status, a.admitted_at, a.discharged_at, a.discharge_summary,
                a.admitted_by,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name
         FROM admissions a
         JOIN patients p ON p.id = a.patient_id
         WHERE a.status = 'Admitted' AND a.location_id = ?
         ORDER BY a.admitted_at DESC LIMIT 10`
      : `SELECT a.id, a.patient_id, a.location_id, a.attending_doctor_id,
                a.ward, a.bed_number, a.triage_level, a.chief_complaint,
                a.status, a.admitted_at, a.discharged_at, a.discharge_summary,
                a.admitted_by,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name
         FROM admissions a
         JOIN patients p ON p.id = a.patient_id
         WHERE a.status = 'Admitted'
         ORDER BY a.admitted_at DESC LIMIT 10`,
    hasLocation ? [locationId] : [],
  );

  return {
    total_patients,
    active_admissions,
    discharged_today,
    pending_prescriptions,
    unpaid_invoices,
    total_revenue_today,
    admissions_by_triage,
    recent_admissions: recentRows,
  };
}

/**
 * Returns dashboard data scoped to a specific patient (by user_id).
 * Used when a Patient role logs in.
 */
export async function getPatientDashboard(userId: number) {
  // Look up the patient record linked to this user account
  const [patientRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, first_name, last_name, mrn FROM patients WHERE user_id = ? LIMIT 1',
    [userId],
  );

  if (!patientRows.length) {
    return {
      patient: null,
      upcoming_appointments: [],
      recent_admissions: [],
      pending_prescriptions: 0,
      unpaid_balance: 0,
    };
  }

  const patient = patientRows[0];
  const patientId = patient.id as number;

  // Upcoming appointments
  const [appointments] = await pool.execute<RowDataPacket[]>(
    `SELECT ap.id, ap.appointment_date, ap.appointment_time, ap.type, ap.status, ap.reason,
            CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name
     FROM appointments ap
     JOIN users doc ON doc.id = ap.doctor_id
     WHERE ap.patient_id = ?
       AND ap.appointment_date >= CURDATE()
       AND ap.status NOT IN ('Cancelled', 'Completed', 'No Show')
     ORDER BY ap.appointment_date ASC, ap.appointment_time ASC
     LIMIT 5`,
    [patientId],
  );

  // Recent admissions
  const [admissions] = await pool.execute<RowDataPacket[]>(
    `SELECT id, chief_complaint, triage_level, status, admitted_at, discharged_at
     FROM admissions
     WHERE patient_id = ?
     ORDER BY admitted_at DESC
     LIMIT 3`,
    [patientId],
  );

  // Pending prescription count
  const [rxRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM prescriptions WHERE patient_id = ? AND status = 'Pending'`,
    [patientId],
  );
  const pending_prescriptions = Number((rxRows[0] as RowDataPacket).total ?? 0);

  // Outstanding balance
  const [balanceRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COALESCE(SUM(balance), 0) AS total
     FROM billing
     WHERE patient_id = ? AND payment_status IN ('Unpaid', 'Partial')`,
    [patientId],
  );
  const unpaid_balance = Number((balanceRows[0] as RowDataPacket).total ?? 0);

  return {
    patient: {
      id: patientId,
      first_name: patient.first_name as string,
      last_name: patient.last_name as string,
      mrn: patient.mrn as string,
    },
    upcoming_appointments: appointments,
    recent_admissions: admissions,
    pending_prescriptions,
    unpaid_balance,
  };
}
