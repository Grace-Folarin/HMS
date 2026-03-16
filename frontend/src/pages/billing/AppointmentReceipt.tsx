import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { appointmentsApi } from '../../api/appointments';
import { billingApi } from '../../api/billing';
import { formatDate, formatCurrency } from '../../utils/formatters';
import type { Appointment, AppointmentBill } from '../../types';

export default function AppointmentReceipt() {
  const { apptId } = useParams<{ apptId: string }>();
  const id = Number(apptId);

  const [appt,  setAppt]  = useState<Appointment | null>(null);
  const [bills, setBills] = useState<AppointmentBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.allSettled([
      appointmentsApi.getById(id),
      billingApi.listAppointmentBillsByAppt(id),
    ]).then(([apptRes, billsRes]) => {
      if (apptRes.status === 'fulfilled') setAppt(apptRes.value.data);
      else setError('Could not load appointment details.');
      if (billsRes.status === 'fulfilled') setBills(billsRes.value.data ?? []);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-500">Loading receipt…</p>
      </div>
    );
  }

  if (error || !appt) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500">{error ?? 'Receipt not found.'}</p>
      </div>
    );
  }

  const totalBilled = bills.reduce((s, b) => s + Number(b.total_amount), 0);
  const totalPaid   = bills.reduce((s, b) => s + Number(b.amount_paid), 0);
  const balance     = totalBilled - totalPaid;

  const overallStatus = bills.length === 0
    ? 'No Bills'
    : totalPaid >= totalBilled
      ? 'Fully Paid'
      : totalPaid > 0
        ? 'Partially Paid'
        : 'Unpaid';

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      {/* Print button — hidden when printing */}
      <div className="flex justify-center py-4 print:hidden">
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>

      {/* Receipt card */}
      <div className="mx-auto max-w-2xl bg-white shadow-lg print:shadow-none print:max-w-full">
        {/* Header */}
        <div className="border-b border-gray-200 px-8 py-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">HMS Clinic</h1>
          <p className="mt-0.5 text-sm text-gray-500">Hospital Management System</p>
          <p className="mt-3 text-lg font-semibold text-gray-800">Appointment Receipt</p>
        </div>

        {/* Patient & appointment info */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-2 px-8 py-5 text-sm">
          <div>
            <span className="font-medium text-gray-600">Patient: </span>
            <span className="text-gray-900">{appt.patient_name ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-600">MRN: </span>
            <span className="font-mono text-gray-900">{appt.mrn ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-600">Doctor: </span>
            <span className="text-gray-900">Dr. {appt.doctor_name ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-600">Date: </span>
            <span className="text-gray-900">
              {formatDate(appt.appointment_date)} at {appt.appointment_time?.slice(0, 5) ?? '—'}
            </span>
          </div>
          <div>
            <span className="font-medium text-gray-600">Type: </span>
            <span className="text-gray-900">{appt.type}</span>
          </div>
          <div>
            <span className="font-medium text-gray-600">Status: </span>
            <span className="text-gray-900">{appt.status}</span>
          </div>
          <div className="col-span-2">
            <span className="font-medium text-gray-600">Payment Status: </span>
            <span className={`font-semibold ${
              overallStatus === 'Fully Paid'    ? 'text-green-700' :
              overallStatus === 'Partially Paid' ? 'text-blue-700'  :
              overallStatus === 'Unpaid'         ? 'text-red-600'   : 'text-gray-600'
            }`}>{overallStatus}</span>
          </div>
        </div>

        {/* Bill items table */}
        <div className="px-8 pb-2">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-y border-gray-200 bg-gray-50">
                <th className="py-2.5 pr-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Description</th>
                <th className="py-2.5 pr-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Type</th>
                <th className="py-2.5 pr-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Qty</th>
                <th className="py-2.5 pr-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Unit Price</th>
                <th className="py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bills.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-sm text-gray-400">No bill items.</td>
                </tr>
              ) : (
                bills.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 text-gray-800">{b.description}</td>
                    <td className="py-2.5 pr-4 text-gray-500">{b.bill_type}</td>
                    <td className="py-2.5 pr-4 text-right text-gray-700">{b.quantity}</td>
                    <td className="py-2.5 pr-4 text-right text-gray-700">{formatCurrency(b.unit_amount)}</td>
                    <td className="py-2.5 text-right font-medium text-gray-900">{formatCurrency(b.total_amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="border-t border-gray-200 px-8 py-5">
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex w-56 justify-between text-sm">
              <span className="text-gray-600">Total Billed:</span>
              <span className="font-semibold text-gray-900">{formatCurrency(totalBilled)}</span>
            </div>
            <div className="flex w-56 justify-between text-sm">
              <span className="text-gray-600">Amount Paid:</span>
              <span className="font-medium text-green-700">{formatCurrency(totalPaid)}</span>
            </div>
            <div className="flex w-56 justify-between border-t border-gray-200 pt-1.5 text-sm">
              <span className={`font-semibold ${balance > 0 ? 'text-red-600' : 'text-green-700'}`}>
                {balance > 0 ? 'Balance Due:' : 'Change:'}
              </span>
              <span className={`font-bold ${balance > 0 ? 'text-red-600' : 'text-green-700'}`}>
                {formatCurrency(Math.abs(balance))}
              </span>
            </div>
          </div>
        </div>

        {/* Payment details per item */}
        {bills.some((b) => b.payment_method) && (
          <div className="border-t border-gray-100 px-8 py-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Payment Details</p>
            <div className="space-y-1">
              {bills.filter((b) => b.payment_method).map((b) => (
                <div key={b.id} className="flex justify-between text-xs text-gray-600">
                  <span>{b.description}</span>
                  <span>{b.payment_method}{b.payment_date ? ` · ${formatDate(b.payment_date)}` : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-gray-200 px-8 py-5 text-center">
          <p className="text-xs text-gray-400">
            Generated on {formatDate(new Date().toISOString())} · HMS Clinic Management System
          </p>
          <p className="mt-1 text-xs text-gray-400">Thank you for choosing our services.</p>
        </div>
      </div>
    </div>
  );
}
