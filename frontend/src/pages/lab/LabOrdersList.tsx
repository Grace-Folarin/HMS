import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Plus, FlaskConical, RefreshCw, CheckCircle, XCircle, ChevronDown } from 'lucide-react';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { labOrderStatusBadge, labPriorityBadge, interpretationBadge } from '../../components/Badge';
import { labApi } from '../../api/lab';
import { admissionsApi } from '../../api/admissions';
import { useAppSelector } from '../../store/hooks';
import { formatDateTime } from '../../utils/formatters';
import type { LabOrder, LabPriority, Interpretation, Admission } from '../../types';

// ─── Types ────────────────────────────────────────────────────────────────────

type StatusFilter = 'All' | 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';

interface NewOrderForm {
  admission_id: string;
  test_name: string;
  test_code: string;
  category: string;
  priority: LabPriority;
  clinical_notes: string;
}

interface ResultForm {
  result_value: string;
  reference_range: string;
  unit: string;
  interpretation: Interpretation | '';
  notes: string;
}

const PRIORITIES: LabPriority[] = ['Routine', 'Urgent', 'STAT'];
const LIMIT = 15;

// ─── Component ────────────────────────────────────────────────────────────────

export default function LabOrdersList() {
  const { user } = useAppSelector((s) => s.auth);
  const canOrder  = user?.role === 'Doctor' || user?.role === 'LocationAdmin' || user?.role === 'SuperAdmin';
  const canResult = user?.role === 'LabTechnician' || user?.role === 'LocationAdmin' || user?.role === 'SuperAdmin';

  const [orders, setOrders]           = useState<LabOrder[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [page, setPage]               = useState(1);
  const [totalPages, setTotalPages]   = useState(1);
  const [total, setTotal]             = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  // New-order modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [admissions, setAdmissions]         = useState<Admission[]>([]);
  const [admLoading, setAdmLoading]         = useState(false);
  const [submitting, setSubmitting]         = useState(false);
  const [submitError, setSubmitError]       = useState<string | null>(null);

  // Result modal
  const [resultOrder, setResultOrder]       = useState<LabOrder | null>(null);
  const [resultSubmitting, setResultSubmitting] = useState(false);
  const [resultError, setResultError]       = useState<string | null>(null);

  // Expand row
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const orderForm = useForm<NewOrderForm>({
    defaultValues: { priority: 'Routine' },
  });
  const resultForm = useForm<ResultForm>({
    defaultValues: { interpretation: '' },
  });

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchOrders = useCallback(async (p: number = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await labApi.list({
        page: p,
        limit: LIMIT,
        status: statusFilter === 'All' ? undefined : statusFilter,
      });
      setOrders(res.data);
      setPage(res.pagination.page);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load lab orders.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { fetchOrders(1); }, [fetchOrders]);

  // Load active admissions when order modal opens
  useEffect(() => {
    if (!showOrderModal) return;
    setAdmLoading(true);
    admissionsApi.list({ status: 'Active', limit: 100 })
      .then((res) => setAdmissions(res.data))
      .catch(() => setAdmissions([]))
      .finally(() => setAdmLoading(false));
  }, [showOrderModal]);

  // ── Submit new order ───────────────────────────────────────────────────────

  const onSubmitOrder = async (data: NewOrderForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await labApi.create({
        admission_id:  Number(data.admission_id),
        test_name:     data.test_name.trim(),
        test_code:     data.test_code.trim()  || undefined,
        category:      data.category.trim()   || undefined,
        priority:      data.priority,
        clinical_notes: data.clinical_notes.trim() || undefined,
      });
      setShowOrderModal(false);
      orderForm.reset();
      fetchOrders(1);
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message ?? 'Failed to create lab order.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Submit result ──────────────────────────────────────────────────────────

  const onSubmitResult = async (data: ResultForm) => {
    if (!resultOrder) return;
    setResultSubmitting(true);
    setResultError(null);
    try {
      await labApi.addResult(resultOrder.id, {
        result_value:    data.result_value.trim(),
        reference_range: data.reference_range.trim() || undefined,
        unit:            data.unit.trim()            || undefined,
        interpretation:  data.interpretation         || undefined,
        notes:           data.notes.trim()           || undefined,
      });
      setResultOrder(null);
      resultForm.reset();
      fetchOrders(page);
    } catch (err: any) {
      setResultError(err?.response?.data?.message ?? 'Failed to record result.');
    } finally {
      setResultSubmitting(false);
    }
  };

  // ── Cancel order ───────────────────────────────────────────────────────────

  const handleCancel = async (id: number) => {
    if (!window.confirm('Cancel this lab order?')) return;
    try {
      await labApi.updateStatus(id, 'Cancelled');
      fetchOrders(page);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to cancel order.');
    }
  };

  // ── Mark In Progress ───────────────────────────────────────────────────────

  const handleMarkInProgress = async (id: number) => {
    try {
      await labApi.updateStatus(id, 'In Progress');
      fetchOrders(page);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to update status.');
    }
  };

  const statusTabs: StatusFilter[] = ['All', 'Pending', 'In Progress', 'Completed', 'Cancelled'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lab Orders</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {loading ? 'Loading…' : `${total} order${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        {canOrder && (
          <button
            onClick={() => { orderForm.reset({ priority: 'Routine' }); setSubmitError(null); setShowOrderModal(true); }}
            className="flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Lab Order
          </button>
        )}
      </div>

      {/* Status tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200 overflow-x-auto">
        {statusTabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setStatusFilter(tab)}
            className={
              'whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors ' +
              (statusFilter === tab
                ? 'border-b-2 border-blue-600 text-blue-600'
                : 'text-gray-500 hover:text-gray-700')
            }
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorMessage message={error} onRetry={() => fetchOrders(page)} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          {orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
                <FlaskConical className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-sm font-semibold text-gray-600">No lab orders found</p>
              <p className="max-w-xs text-xs text-gray-400">
                Lab orders placed by doctors will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px]">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Test</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Patient</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Ordered By</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Priority</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Result</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Ordered At</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {orders.map((order) => (
                      <>
                        <tr
                          key={order.id}
                          className="transition-colors hover:bg-gray-50 cursor-pointer"
                          onClick={() => setExpandedId(expandedId === order.id ? null : order.id)}
                        >
                          {/* Test */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <ChevronDown className={`h-3.5 w-3.5 text-gray-400 transition-transform ${expandedId === order.id ? 'rotate-180' : ''}`} />
                              <div>
                                <p className="text-sm font-medium text-gray-900">{order.test_name}</p>
                                {order.test_code && <p className="text-xs text-gray-400">{order.test_code}</p>}
                                {order.category && <p className="text-xs text-gray-400">{order.category}</p>}
                              </div>
                            </div>
                          </td>
                          {/* Patient */}
                          <td className="px-4 py-3">
                            <p className="text-sm font-medium text-gray-900">{order.patient_name ?? '—'}</p>
                            {order.mrn && <p className="text-xs text-gray-400">{order.mrn}</p>}
                            <Link
                              to={`/admissions/${order.admission_id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs font-medium text-blue-600 hover:underline"
                            >
                              Admission #{order.admission_id}
                            </Link>
                          </td>
                          {/* Ordered By */}
                          <td className="px-4 py-3 text-sm text-gray-700">{order.ordered_by_name ?? '—'}</td>
                          {/* Priority */}
                          <td className="px-4 py-3">{labPriorityBadge(order.priority)}</td>
                          {/* Status */}
                          <td className="px-4 py-3">{labOrderStatusBadge(order.status)}</td>
                          {/* Result summary */}
                          <td className="px-4 py-3">
                            {order.result_value ? (
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {order.result_value} {order.unit ?? ''}
                                </p>
                                {interpretationBadge(order.interpretation)}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )}
                          </td>
                          {/* Created At */}
                          <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                            {formatDateTime(order.created_at)}
                          </td>
                          {/* Actions */}
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-2">
                              {canResult && order.status === 'Pending' && (
                                <button
                                  onClick={() => handleMarkInProgress(order.id)}
                                  className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                                >
                                  Start
                                </button>
                              )}
                              {canResult && order.status === 'In Progress' && (
                                <button
                                  onClick={() => { setResultOrder(order); resultForm.reset({ interpretation: '' }); setResultError(null); }}
                                  className="flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100 transition-colors"
                                >
                                  <CheckCircle className="h-3.5 w-3.5" />
                                  Enter Result
                                </button>
                              )}
                              {(canOrder || canResult) && (order.status === 'Pending' || order.status === 'In Progress') && (
                                <button
                                  onClick={() => handleCancel(order.id)}
                                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:text-red-800 transition-colors"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expanded row — clinical notes + result details */}
                        {expandedId === order.id && (
                          <tr key={`${order.id}-details`} className="bg-blue-50/40">
                            <td colSpan={8} className="px-8 py-4">
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {order.clinical_notes && (
                                  <div>
                                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Clinical Notes</p>
                                    <p className="text-sm text-gray-700">{order.clinical_notes}</p>
                                  </div>
                                )}
                                {order.result_value && (
                                  <div>
                                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Result Details</p>
                                    <p className="text-sm text-gray-700">
                                      <span className="font-medium">Value:</span> {order.result_value} {order.unit ?? ''}
                                    </p>
                                    {order.reference_range && (
                                      <p className="text-sm text-gray-700">
                                        <span className="font-medium">Reference:</span> {order.reference_range}
                                      </p>
                                    )}
                                    {order.result_notes && (
                                      <p className="text-sm text-gray-700">
                                        <span className="font-medium">Notes:</span> {order.result_notes}
                                      </p>
                                    )}
                                    {order.processed_by_name && (
                                      <p className="text-xs text-gray-500 mt-1">
                                        Processed by {order.processed_by_name}
                                        {order.result_date ? ` · ${formatDateTime(order.result_date)}` : ''}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} totalPages={totalPages} onPageChange={(p) => fetchOrders(p)} />
            </>
          )}
        </div>
      )}

      {/* New lab order modal */}
      <Modal isOpen={showOrderModal} onClose={() => { if (!submitting) { setShowOrderModal(false); orderForm.reset(); }}} title="New Lab Order" size="lg">
        {admLoading ? <PageLoader /> : (
          <form onSubmit={orderForm.handleSubmit(onSubmitOrder)} className="space-y-4">
            {submitError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Admission <span className="text-red-500">*</span></label>
              <select {...orderForm.register('admission_id', { required: true })} className="input-field">
                <option value="">Select active admission…</option>
                {admissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    #{a.id}{a.patient_name ? ` — ${a.patient_name}` : ''}{a.chief_complaint ? ` (${a.chief_complaint})` : ''}
                  </option>
                ))}
              </select>
              {admissions.length === 0 && !admLoading && (
                <p className="mt-1 text-xs text-amber-600">No active admissions found for this location.</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Test Name <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="e.g. Full Blood Count"
                  {...orderForm.register('test_name', { required: true })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Test Code</label>
                <input type="text" placeholder="e.g. FBC, LFT" {...orderForm.register('test_code')} className="input-field" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Category</label>
                <input type="text" placeholder="e.g. Haematology, Chemistry" {...orderForm.register('category')} className="input-field" />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Priority <span className="text-red-500">*</span></label>
                <select {...orderForm.register('priority')} className="input-field">
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Clinical Notes</label>
              <textarea rows={2} placeholder="Relevant clinical context…" {...orderForm.register('clinical_notes')} className="input-field resize-none" />
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button type="button" onClick={() => setShowOrderModal(false)} disabled={submitting} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
                {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><Plus className="h-4 w-4" />Create Order</>}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Enter result modal */}
      <Modal isOpen={!!resultOrder} onClose={() => { if (!resultSubmitting) { setResultOrder(null); resultForm.reset(); }}} title={`Enter Result — ${resultOrder?.test_name ?? ''}`} size="lg">
        <form onSubmit={resultForm.handleSubmit(onSubmitResult)} className="space-y-4">
          {resultError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{resultError}</div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Result Value <span className="text-red-500">*</span></label>
            <input type="text" placeholder="e.g. 14.2, Negative, See report" {...resultForm.register('result_value', { required: true })} className="input-field" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Unit</label>
              <input type="text" placeholder="e.g. g/dL, mmol/L" {...resultForm.register('unit')} className="input-field" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Reference Range</label>
              <input type="text" placeholder="e.g. 12.0–16.0" {...resultForm.register('reference_range')} className="input-field" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Interpretation</label>
              <select {...resultForm.register('interpretation')} className="input-field">
                <option value="">— Select —</option>
                {(['Normal', 'Low', 'High', 'Critical'] as Interpretation[]).map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Additional Notes</label>
            <textarea rows={2} placeholder="Any additional findings or comments…" {...resultForm.register('notes')} className="input-field resize-none" />
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setResultOrder(null)} disabled={resultSubmitting} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={resultSubmitting} className="btn-primary flex items-center gap-2">
              {resultSubmitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><CheckCircle className="h-4 w-4" />Record Result</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
