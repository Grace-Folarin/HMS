import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Printer, FlaskConical } from 'lucide-react';
import { appointmentsApi } from '../../api/appointments';
import { labApi } from '../../api/lab';
import { formatDate } from '../../utils/formatters';
import type { Appointment, LabOrder } from '../../types';

function interpretationClass(interp: string | null | undefined) {
  switch (interp) {
    case 'Normal':   return 'bg-green-50  text-green-700  border-green-200';
    case 'Low':      return 'bg-blue-50   text-blue-700   border-blue-200';
    case 'High':     return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'Critical': return 'bg-red-50    text-red-700    border-red-200';
    default:         return 'bg-gray-50   text-gray-600   border-gray-200';
  }
}

function fmtDateTime(dt: string | null | undefined) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('en-NG', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function LabResultsReport() {
  const { apptId } = useParams<{ apptId: string }>();
  const id = Number(apptId);

  const [appt,   setAppt]   = useState<Appointment | null>(null);
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.allSettled([
      appointmentsApi.getById(id),
      labApi.getByAppointment(id),
    ]).then(([apptRes, labRes]) => {
      if (apptRes.status === 'fulfilled') setAppt(apptRes.value.data);
      else setError('Could not load appointment details.');
      if (labRes.status === 'fulfilled') setOrders(labRes.value.data ?? []);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-gray-500">Loading lab results…</p>
      </div>
    );
  }

  if (error || !appt) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500">{error ?? 'Report not found.'}</p>
      </div>
    );
  }

  const completedOrders = orders.filter((o) => o.status === 'Completed');
  const pendingOrders   = orders.filter((o) => o.status !== 'Completed');

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      {/* Print button — hidden when printing */}
      <div className="flex justify-center gap-3 py-4 print:hidden">
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <Printer className="h-4 w-4" />
          Print Report
        </button>
      </div>

      {/* Report card */}
      <div className="mx-auto max-w-3xl bg-white shadow-lg print:shadow-none print:max-w-full">

        {/* ── Header ── */}
        <div className="border-b border-gray-200 px-8 py-6 text-center">
          <div className="flex justify-center mb-2 print:hidden">
            <FlaskConical className="h-8 w-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">HMS Clinic</h1>
          <p className="mt-0.5 text-sm text-gray-500">Hospital Management System</p>
          <p className="mt-3 text-lg font-semibold text-gray-800">Laboratory Results Report</p>
        </div>

        {/* ── Patient & appointment info ── */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-2 px-8 py-5 text-sm border-b border-gray-100">
          <div>
            <span className="font-medium text-gray-500">Patient: </span>
            <span className="font-semibold text-gray-900">{appt.patient_name ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-500">MRN: </span>
            <span className="font-mono text-gray-900">{appt.mrn ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-500">Requesting Doctor: </span>
            <span className="text-gray-900">Dr. {appt.doctor_name ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-500">Appointment Date: </span>
            <span className="text-gray-900">
              {formatDate(appt.appointment_date)} at {appt.appointment_time?.slice(0, 5) ?? '—'}
            </span>
          </div>
          <div>
            <span className="font-medium text-gray-500">Location: </span>
            <span className="text-gray-900">{appt.location_name ?? '—'}</span>
          </div>
          <div>
            <span className="font-medium text-gray-500">Report Generated: </span>
            <span className="text-gray-900">{formatDate(new Date().toISOString())}</span>
          </div>
          <div className="col-span-2">
            <span className="font-medium text-gray-500">Tests ordered: </span>
            <span className="text-gray-900">{orders.length}</span>
            {pendingOrders.length > 0 && (
              <span className="ml-2 text-xs text-orange-600">
                ({pendingOrders.length} pending / awaiting results)
              </span>
            )}
          </div>
        </div>

        {/* ── Completed results ── */}
        {completedOrders.length > 0 && (
          <div className="px-8 py-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Test Results</p>

            {completedOrders.map((order, idx) => (
              <div key={order.id} className="rounded-lg border border-gray-200 overflow-hidden">
                {/* Test header */}
                <div className="flex items-start justify-between bg-gray-50 px-5 py-3">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {idx + 1}. {order.test_name}
                      {order.test_code && (
                        <span className="ml-2 font-mono text-xs text-gray-400">({order.test_code})</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {[order.category, order.priority].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {order.interpretation && (
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${interpretationClass(order.interpretation)}`}>
                      {order.interpretation}
                    </span>
                  )}
                </div>

                {/* Result body */}
                <div className="divide-y divide-gray-100 px-5 py-3 text-sm space-y-2">
                  {/* Result value */}
                  <div className="pb-2">
                    <p className="text-xs font-medium text-gray-400 mb-0.5">Result</p>
                    <p className={`font-semibold text-base ${
                      order.interpretation === 'Critical' ? 'text-red-700' :
                      order.interpretation === 'High'     ? 'text-orange-700' :
                      order.interpretation === 'Low'      ? 'text-blue-700' : 'text-gray-900'
                    }`}>
                      {order.result_value ?? '—'}
                      {order.unit && <span className="ml-1 text-xs font-normal text-gray-500">{order.unit}</span>}
                    </p>
                  </div>

                  {/* Reference range */}
                  {order.reference_range && (
                    <div className="py-2">
                      <p className="text-xs font-medium text-gray-400 mb-0.5">Reference Range</p>
                      <p className="text-gray-700">{order.reference_range}</p>
                    </div>
                  )}

                  {/* Lab technician notes */}
                  {order.result_notes && (
                    <div className="py-2">
                      <p className="text-xs font-medium text-gray-400 mb-0.5">Lab Technician Notes</p>
                      <p className="text-gray-700 whitespace-pre-line">{order.result_notes}</p>
                    </div>
                  )}

                  {/* Clinical notes */}
                  {order.clinical_notes && (
                    <div className="py-2">
                      <p className="text-xs font-medium text-gray-400 mb-0.5">Clinical Notes (Doctor)</p>
                      <p className="text-gray-600 italic">{order.clinical_notes}</p>
                    </div>
                  )}

                  {/* Meta row */}
                  <div className="pt-2 flex flex-wrap gap-x-6 gap-y-0.5 text-xs text-gray-400">
                    {order.processed_by_name && (
                      <span>Processed by: <span className="text-gray-600">{order.processed_by_name}</span></span>
                    )}
                    {order.result_date && (
                      <span>Result date: <span className="text-gray-600">{fmtDateTime(order.result_date)}</span></span>
                    )}
                    {order.ordered_by_name && (
                      <span>Ordered by: <span className="text-gray-600">Dr. {order.ordered_by_name}</span></span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Pending tests ── */}
        {pendingOrders.length > 0 && (
          <div className="px-8 pb-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Pending Tests</p>
            <div className="rounded-lg border border-orange-100 bg-orange-50 divide-y divide-orange-100">
              {pendingOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="font-medium text-gray-800">{order.test_name}</span>
                  <span className="text-xs text-orange-600 font-medium">{order.status}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-400">These tests are still being processed.</p>
          </div>
        )}

        {/* ── No results at all ── */}
        {orders.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 px-8 py-12 text-center">
            <FlaskConical className="h-10 w-10 text-gray-200" />
            <p className="text-gray-500">No lab orders found for this appointment.</p>
          </div>
        )}

        {/* ── Footer ── */}
        <div className="border-t border-gray-200 px-8 py-5 text-center">
          <p className="text-xs text-gray-400">
            This report was generated from HMS Clinic Management System.
          </p>
          <p className="mt-0.5 text-xs text-gray-400">
            Results should be interpreted in conjunction with clinical findings by a qualified physician.
          </p>
        </div>
      </div>
    </div>
  );
}
