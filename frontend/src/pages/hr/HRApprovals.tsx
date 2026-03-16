import { useEffect, useState, useCallback } from 'react';
import {
  ClipboardCheck, ShieldCheck, Wallet, CheckCircle,
  ThumbsUp, ThumbsDown, Clock, CreditCard,
} from 'lucide-react';
import { hrApi } from '../../api/hr';
import type { AppointmentApproval, PendingPaymentApproval } from '../../api/hr';
import type { WaiverItem } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Badge } from '../../components/Badge';
import { formatDate } from '../../utils/formatters';

function formatCurrency(amount: number | string) {
  return `₦${Number(amount).toLocaleString('en-NG', { minimumFractionDigits: 2 })}`;
}

type MainTab = 'approvals' | 'payments' | 'waivers';
type WaiverTab = 'appointment' | 'admission';

const HR_APPROVAL_CATEGORIES = ['Casual Staff', 'Permanent Staff', 'Officer', 'Supervisor'];

export default function HRApprovalsPage() {
  const [mainTab, setMainTab] = useState<MainTab>('approvals');

  // ── Appointment approval state ─────────────────────────────────────────────
  const [approvals, setApprovals] = useState<AppointmentApproval[]>([]);
  const [approvalsLoading, setApprovalsLoading] = useState(true);
  const [approvalsError, setApprovalsError] = useState('');
  const [actioning, setActioning] = useState<Record<number, 'approving' | 'rejecting' | null>>({});
  const [rejectModalId, setRejectModalId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // ── Payment approval state ─────────────────────────────────────────────────
  const [payments, setPayments] = useState<PendingPaymentApproval[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState('');
  const [payActioning, setPayActioning] = useState<Record<string, 'approving' | 'rejecting' | null>>({});
  const [payRejectKey, setPayRejectKey] = useState<string | null>(null);
  const [payRejectReason, setPayRejectReason] = useState('');

  // ── Waiver state ───────────────────────────────────────────────────────────
  const [waivers, setWaivers] = useState<WaiverItem[]>([]);
  const [waiversLoading, setWaiversLoading] = useState(true);
  const [waiversError, setWaiversError] = useState('');
  const [waiverTab, setWaiverTab] = useState<WaiverTab>('appointment');
  const [waiving, setWaiving] = useState<Record<string, boolean>>({});

  // ── Loaders ────────────────────────────────────────────────────────────────
  const loadApprovals = useCallback(async () => {
    setApprovalsLoading(true); setApprovalsError('');
    try {
      const res = await hrApi.listAppointmentApprovals();
      setApprovals(res.data);
    } catch (err: unknown) {
      setApprovalsError((err as Error).message || 'Failed to load appointment approvals');
    } finally { setApprovalsLoading(false); }
  }, []);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true); setPaymentsError('');
    try {
      const res = await hrApi.listPaymentApprovals();
      setPayments(res.data);
    } catch (err: unknown) {
      setPaymentsError((err as Error).message || 'Failed to load payment approvals');
    } finally { setPaymentsLoading(false); }
  }, []);

  const loadWaivers = useCallback(async () => {
    setWaiversLoading(true); setWaiversError('');
    try {
      const res = await hrApi.listPendingWaivers();
      setWaivers(res.data);
    } catch (err: unknown) {
      setWaiversError((err as Error).message || 'Failed to load waivers');
    } finally { setWaiversLoading(false); }
  }, []);

  useEffect(() => { loadApprovals(); }, [loadApprovals]);
  useEffect(() => { loadPayments(); }, [loadPayments]);
  useEffect(() => { loadWaivers(); }, [loadWaivers]);

  // ── Appointment actions ────────────────────────────────────────────────────
  const handleApprove = async (id: number) => {
    setActioning((p) => ({ ...p, [id]: 'approving' }));
    try {
      await hrApi.approveAppointment(id);
      setApprovals((prev) => prev.filter((a) => a.id !== id));
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to approve appointment');
    } finally { setActioning((p) => ({ ...p, [id]: null })); }
  };

  const handleRejectConfirm = async () => {
    if (!rejectModalId || !rejectReason.trim()) return;
    setActioning((p) => ({ ...p, [rejectModalId]: 'rejecting' }));
    try {
      await hrApi.rejectAppointment(rejectModalId, rejectReason.trim());
      setApprovals((prev) => prev.filter((a) => a.id !== rejectModalId));
      setRejectModalId(null); setRejectReason('');
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to reject appointment');
    } finally { setActioning((p) => ({ ...p, [rejectModalId!]: null })); }
  };

  // ── Payment actions ────────────────────────────────────────────────────────
  const payKey = (p: PendingPaymentApproval) => `${p.bill_source}-${p.id}`;

  const handlePayApprove = async (item: PendingPaymentApproval) => {
    const k = payKey(item);
    setPayActioning((p) => ({ ...p, [k]: 'approving' }));
    try {
      await hrApi.approvePayment(item.bill_source, item.id);
      setPayments((prev) => prev.filter((p) => payKey(p) !== k));
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to approve payment');
    } finally { setPayActioning((p) => ({ ...p, [k]: null })); }
  };

  const handlePayRejectConfirm = async () => {
    if (!payRejectKey || !payRejectReason.trim()) return;
    const item = payments.find((p) => payKey(p) === payRejectKey);
    if (!item) return;
    setPayActioning((p) => ({ ...p, [payRejectKey]: 'rejecting' }));
    try {
      await hrApi.rejectPayment(item.bill_source, item.id, payRejectReason.trim());
      setPayments((prev) => prev.filter((p) => payKey(p) !== payRejectKey));
      setPayRejectKey(null); setPayRejectReason('');
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to reject payment');
    } finally { setPayActioning((p) => ({ ...p, [payRejectKey!]: null })); }
  };

  // ── Waiver actions ─────────────────────────────────────────────────────────
  const handleWaive = async (item: WaiverItem) => {
    const key = `${item.visit_type}-${item.visit_id}`;
    setWaiving((p) => ({ ...p, [key]: true }));
    try {
      await hrApi.waiveVisit(item.visit_type, item.visit_id);
      setWaivers((prev) =>
        prev.filter((i) => !(i.visit_type === item.visit_type && i.visit_id === item.visit_id)),
      );
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to waive bills');
    } finally { setWaiving((p) => ({ ...p, [key]: false })); }
  };

  const entitlementBadge = (item: WaiverItem) => {
    if (item.hmo_entitled && item.salary_deduction) return <Badge variant="purple">HMO + Salary</Badge>;
    if (item.hmo_entitled) return <Badge variant="info">HMO</Badge>;
    return <Badge variant="success">Salary Deduction</Badge>;
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <ClipboardCheck className="h-6 w-6 text-purple-600" />
          HR Approvals
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Approve appointments, HMO/Salary Deduction payments, and bill waivers
        </p>
      </div>

      {/* Summary chips */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-purple-50 px-4 py-2">
          <Clock className="h-4 w-4 text-purple-600" />
          <span className="text-sm font-medium text-purple-700">
            {approvals.length} appointment{approvals.length !== 1 ? 's' : ''} awaiting approval
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-4 py-2">
          <CreditCard className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-medium text-blue-700">
            {payments.length} payment{payments.length !== 1 ? 's' : ''} awaiting approval
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-2">
          <Wallet className="h-4 w-4 text-amber-600" />
          <span className="text-sm font-medium text-amber-700">
            {waivers.length} bill waiver{waivers.length !== 1 ? 's' : ''} pending
          </span>
        </div>
      </div>

      {/* Main tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-6">
          {([
            { key: 'approvals', label: 'Appointment Approvals', count: approvals.length },
            { key: 'payments',  label: 'Payment Approvals',     count: payments.length },
            { key: 'waivers',   label: 'Bill Waivers',          count: waivers.length },
          ] as { key: MainTab; label: string; count: number }[]).map(({ key, label, count }) => (
            <button
              key={key}
              onClick={() => setMainTab(key)}
              className={`border-b-2 px-1 pb-3 text-sm font-medium transition-colors ${
                mainTab === key
                  ? 'border-purple-600 text-purple-600'
                  : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
              }`}
            >
              {label}
              <span className={`ml-1.5 rounded-full px-2 py-0.5 text-xs ${
                mainTab === key ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'
              }`}>
                {count}
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* ── Appointment Approvals panel ──────────────────────────────────────── */}
      {mainTab === 'approvals' && (
        <div className="space-y-4">
          <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
            Staff categories <strong>Casual Staff → Supervisor</strong> require HR approval before their appointment reaches a doctor. Managers and above are scheduled directly.
          </div>
          {approvalsLoading ? <PageLoader /> : approvalsError ? (
            <ErrorMessage message={approvalsError} onRetry={loadApprovals} />
          ) : approvals.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
              <CheckCircle className="mb-3 h-10 w-10 text-green-400" />
              <p className="font-medium text-gray-600">No pending approvals</p>
              <p className="mt-1 text-sm text-gray-400">All lower-tier staff appointments have been reviewed</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {['Patient / Category', 'Appointment', 'Doctor', 'Booked By', 'Actions'].map((h) => (
                      <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {approvals.map((appt) => {
                    const isBusy = !!actioning[appt.id];
                    return (
                      <tr key={appt.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <p className="font-medium text-gray-900">{appt.patient_name}</p>
                          <p className="text-xs text-gray-400">MRN: {appt.mrn}</p>
                          <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                            HR_APPROVAL_CATEGORIES.includes(appt.staff_category)
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-green-100 text-green-700'
                          }`}>{appt.staff_category}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-medium text-gray-900">{formatDate(appt.appointment_date)}</p>
                          <p className="text-xs text-gray-500">{String(appt.appointment_time).slice(0, 5)}</p>
                          <p className="text-xs text-gray-400">{appt.type}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">{appt.doctor_name}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">{appt.created_by_name}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button onClick={() => handleApprove(appt.id)} disabled={isBusy}
                              className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60">
                              <ThumbsUp className="h-3 w-3" />
                              {actioning[appt.id] === 'approving' ? 'Approving…' : 'Approve'}
                            </button>
                            <button onClick={() => { setRejectModalId(appt.id); setRejectReason(''); }} disabled={isBusy}
                              className="flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
                              <ThumbsDown className="h-3 w-3" />
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Payment Approvals panel ──────────────────────────────────────────── */}
      {mainTab === 'payments' && (
        <div className="space-y-4">
          <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
            Bills below were submitted with <strong>HMO</strong> or <strong>Salary Deduction</strong> as payment method.
            Approving will mark the bill as <strong>Paid</strong>. Rejecting resets the bill to <strong>Pending</strong> so billing can collect via another method.
          </div>

          {paymentsLoading ? <PageLoader /> : paymentsError ? (
            <ErrorMessage message={paymentsError} onRetry={loadPayments} />
          ) : payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
              <CheckCircle className="mb-3 h-10 w-10 text-green-400" />
              <p className="font-medium text-gray-600">No pending payment approvals</p>
              <p className="mt-1 text-sm text-gray-400">All HMO and Salary Deduction payments have been reviewed</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {['Patient', 'Bill / Invoice', 'Payment Method', 'Amount', 'Generated By', 'Actions'].map((h) => (
                      <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {payments.map((item) => {
                    const k = payKey(item);
                    const isBusy = !!payActioning[k];
                    return (
                      <tr key={k} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <p className="font-medium text-gray-900">{item.patient_name}</p>
                          <p className="text-xs text-gray-400">MRN: {item.mrn}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-mono text-sm font-medium text-gray-900">{item.bill_number}</p>
                          <p className="text-xs text-gray-500">
                            {item.bill_source === 'appointment_bill'
                              ? `Appointment · ${formatDate(item.appointment_date)} ${item.appointment_time ? String(item.appointment_time).slice(0,5) : ''}`
                              : 'Admission Invoice'}
                          </p>
                          <p className="text-xs text-gray-400">{formatDate(item.created_at)}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            item.payment_method === 'HMO'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-green-100 text-green-700'
                          }`}>
                            {item.payment_method}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                          {formatCurrency(item.total_amount)}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{item.generated_by_name}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button onClick={() => handlePayApprove(item)} disabled={isBusy}
                              className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60">
                              <ThumbsUp className="h-3 w-3" />
                              {payActioning[k] === 'approving' ? 'Approving…' : 'Approve'}
                            </button>
                            <button onClick={() => { setPayRejectKey(k); setPayRejectReason(''); }} disabled={isBusy}
                              className="flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
                              <ThumbsDown className="h-3 w-3" />
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Bill Waivers panel ───────────────────────────────────────────────── */}
      {mainTab === 'waivers' && (
        <div className="space-y-4">
          <div className="flex gap-1 rounded-xl bg-gray-100 p-1 w-fit">
            {(['appointment', 'admission'] as WaiverTab[]).map((t) => (
              <button key={t} onClick={() => setWaiverTab(t)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  waiverTab === t ? 'bg-white text-purple-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}>
                {t === 'appointment' ? 'Outpatient' : 'Inpatient'}
                <span className="ml-1.5 rounded-full bg-gray-200 px-1.5 py-0.5 text-xs">
                  {waivers.filter((w) => w.visit_type === t).length}
                </span>
              </button>
            ))}
          </div>

          {waiversLoading ? <PageLoader /> : waiversError ? (
            <ErrorMessage message={waiversError} onRetry={loadWaivers} />
          ) : (() => {
            const visible = waivers.filter((i) => i.visit_type === waiverTab);
            return visible.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
                <CheckCircle className="mb-3 h-10 w-10 text-green-400" />
                <p className="font-medium text-gray-600">No pending waivers</p>
                <p className="mt-1 text-sm text-gray-400">
                  All {waiverTab === 'appointment' ? 'outpatient' : 'inpatient'} bills for entitled staff are cleared
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Patient / Staff', 'Date', 'Entitlement', 'Total Billed', 'Status', 'Action'].map((h) => (
                        <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {visible.map((item) => {
                      const key = `${item.visit_type}-${item.visit_id}`;
                      return (
                        <tr key={key} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <p className="font-medium text-gray-900">{item.patient_name}</p>
                            <p className="text-xs text-gray-500">MRN: {item.patient_mrn}</p>
                            <p className="text-xs text-gray-400">Staff: {item.staff_name} ({item.staff_role})</p>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-700">{formatDate(item.visit_date)}</td>
                          <td className="px-6 py-4">{entitlementBadge(item)}</td>
                          <td className="px-6 py-4 text-sm font-medium text-gray-900">
                            {formatCurrency(item.total_billed)}
                            <p className="text-xs text-gray-400">{item.bill_count} bill{item.bill_count !== 1 ? 's' : ''}</p>
                          </td>
                          <td className="px-6 py-4"><Badge variant="warning">Pending Waiver</Badge></td>
                          <td className="px-6 py-4">
                            <button onClick={() => handleWaive(item)} disabled={waiving[key]}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-60">
                              {waiving[key] ? 'Approving…' : 'Approve Waiver'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      )}

      {/* ── Appointment Reject Modal ─────────────────────────────────────────── */}
      {rejectModalId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Reject Appointment</h3>
            <p className="mt-1 text-sm text-gray-500">Provide a reason. The patient will be notified.</p>
            <textarea
              className="mt-4 w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-red-400 focus:outline-none focus:ring-1 focus:ring-red-400"
              rows={3} placeholder="Reason for rejection…"
              value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => { setRejectModalId(null); setRejectReason(''); }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handleRejectConfirm}
                disabled={!rejectReason.trim() || actioning[rejectModalId] === 'rejecting'}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
                {actioning[rejectModalId] === 'rejecting' ? 'Rejecting…' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Payment Reject Modal ─────────────────────────────────────────────── */}
      {payRejectKey !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Reject Payment Method</h3>
            <p className="mt-1 text-sm text-gray-500">
              The bill will reset to Pending and billing staff will need to collect payment via another method.
            </p>
            <textarea
              className="mt-4 w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-red-400 focus:outline-none focus:ring-1 focus:ring-red-400"
              rows={3} placeholder="Reason for rejection…"
              value={payRejectReason} onChange={(e) => setPayRejectReason(e.target.value)}
            />
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => { setPayRejectKey(null); setPayRejectReason(''); }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handlePayRejectConfirm}
                disabled={!payRejectReason.trim() || payActioning[payRejectKey] === 'rejecting'}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
                {payActioning[payRejectKey] === 'rejecting' ? 'Rejecting…' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
