import { pool } from '../config/database';
import { RowDataPacket } from 'mysql2';

let mrnCounter = 0;
let invoiceCounter = 0;

async function getLastSequence(pattern: 'MRN' | 'ADM' | 'INV'): Promise<number> {
  const tableMap: Record<string, string> = {
    MRN: 'patients',
    ADM: 'admissions',
    INV: 'billing',
  };
  const colMap: Record<string, string> = {
    MRN: 'mrn',
    ADM: 'admission_number',
    INV: 'invoice_number',
  };
  const table = tableMap[pattern];
  const col = colMap[pattern];
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ${col} FROM ${table} ORDER BY id DESC LIMIT 1`,
  );
  if (rows.length === 0) return 0;
  const last = rows[0][col] as string;
  const parts = last.split('-');
  return parseInt(parts[parts.length - 1], 10) || 0;
}

export async function generateMRN(): Promise<string> {
  if (mrnCounter === 0) {
    mrnCounter = await getLastSequence('MRN');
  }
  mrnCounter++;
  return `MRN-${String(mrnCounter).padStart(4, '0')}`;
}

export async function generateAdmissionNumber(): Promise<string> {
  const last = await getLastSequence('ADM');
  const next = last + 1;
  return `ADM-${String(next).padStart(4, '0')}`;
}

export async function generateInvoiceNumber(): Promise<string> {
  if (invoiceCounter === 0) {
    invoiceCounter = await getLastSequence('INV');
  }
  invoiceCounter++;
  return `INV-${String(invoiceCounter).padStart(4, '0')}`;
}

export async function generateBillNumber(): Promise<string> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT bill_number FROM appointment_bills ORDER BY id DESC LIMIT 1`,
  );
  let next = 1;
  if (rows.length) {
    const last = rows[0].bill_number as string;
    const parts = last.split('-');
    next = (parseInt(parts[parts.length - 1], 10) || 0) + 1;
  }
  return `BILL-${String(next).padStart(4, '0')}`;
}
