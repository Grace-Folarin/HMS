import { useEffect, useState, useCallback } from 'react';
import { ArrowLeftRight, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { referralsApi } from '../../api/referrals';
import { useAppSelector } from '../../store/hooks';
import type { Referral, ReferralStatus, ReferralUrgency } from '../../types';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { formatDateTime } from '../../utils/formatters';

const STATUS_TABS: (ReferralStatus | 'All')[] = ['All', 'Pending', 'Accepted', 'Completed', 'Rejected', 'Cancelled'];

const URGENCY_COLOURS: Record<ReferralUrgency, string> = {
  Routine:   'bg-gray-100  text-gray-600',
  Urgent:    'bg-yellow-100 text-yellow-700',
  Emergency: 'bg-red-100   text-red-700',
};

const STATUS_COLOURS: Record<ReferralStatus, string> = {
  Pending:   'bg-yellow-100 text-yellow-700',
  Accepted:  'bg-blue-100   text-blue-700',
  Completed: 'bg-green-100  text-green-700',
  Rejected:  'bg-red-100    text-red-700',
  Cancelled: 'bg-gray-100   text-gray-600',
};

const PAGE_SIZE = 15;

interface CreateForm {
  patient_id: string;
  referral_type: 'Internal' | 'External';
  to_doctor_id: string;
  to_location_id: string;
  to_facility_name: string;
  specialty: string;
  reason: string;
  urgency: ReferralUrgency;
  clinical_summary: string;
}

const EMPTY_FORM: CreateForm = {
  patient_id: '', referral_type: 'Internal',
  to_doctor_id: '', to_location_id: '', to_facility_name: '',
  specialty: '', reason: '', urgency: 'Routine', clinical_summary: '',
};

export default function ReferralsList() {
  const { user } = useAppSelector((s) => s.auth);
  const isAdmin  = user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin';
  const isDoctor = user?.role === 'Doctor';
  const canCreate = isAdmin || isDoctor;
  const canUpdate = isAdmin || isDoctor;

  const [referrals, setReferrals]   = useState<Referral[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [tab, setTab]               = useState<ReferralStatus | 'All'>('All');

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm]             = useState<CreateForm>(EMPTY_FORM);
  const [creating, setCreating]     = useState(false);
  const [createError, setCreateError] = useState('');

  // Status update modal
  const [statusRef, setStatusRef]   = useState<Referral | null>(null);
  const [newStatus, setNewStatus]   = useState<'Accepted' | 'Rejected' | 'Completed' | 'Cancelled'>('Accepted');
  const [respNotes, setRespNotes]   = useState('');
  const [updating, setUpdating]     = useState(false);
  const [updateError, setUpdateError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await referralsApi.list({
        page, limit: PAGE_SIZE,
        status: tab === 'All' ? undefined : tab,
      });
      setReferrals(res.data as unknown as Referral[]);
      const meta = res.meta as { totalPages: number } | undefined;
      setTotalPages(meta?.totalPages ?? 1);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load referrals');
    } finally {
      setLoading(false);
    }
  }, [page, tab]);

  useEffect(() => { load(); }, [load]);

  // ── Create ────────────────────────────────────────────────────────────────
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true); setCreateError('');
    try {
      await referralsApi.create({
        patient_id: parseInt(form.patient_id, 10),
        referral_type: form.referral_type,
        to_doctor_id:     form.to_doctor_id     ? parseInt(form.to_doctor_id, 10)     : undefined,
        to_location_id:   form.to_location_id   ? parseInt(form.to_location_id, 10)   : undefined,
        to_facility_name: form.to_facility_name || undefined,
        specialty:        form.specialty        || undefined,
        reason:           form.reason,
        urgency:          form.urgency,
        clinical_summary: form.clinical_summary || undefined,
      });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      load();
    } catch (err: unknown) {
      setCreateError((err as Error).message || 'Failed to create referral');
    } finally {
      setCreating(false);
    }
  }

  // ── Status update ─────────────────────────────────────────────────────────
  function openStatusModal(ref: Referral, status: 'Accepted' | 'Rejected' | 'Completed' | 'Cancelled') {
    setStatusRef(ref);
    setNewStatus(status);
    setRespNotes('');
    setUpdateError('');
  }

  async function handleStatusUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!statusRef) return;
    setUpdating(true); setUpdateError('');
    try {
      await referralsApi.updateStatus(statusRef.id, {
        status: newStatus,
        response_notes: respNotes || undefined,
      });
      setStatusRef(null);
      load();
    } catch (err: unknown) {
      setUpdateError((err as Error).message || 'Update failed');
    } finally {
      setUpdating(false);
    }
  }

  if (loading && referrals.length === 0) return (
    <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  );
  if (error && referrals.length === 0) return <ErrorMessage message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Referrals</h1>
          <p className="text-sm text-gray-500">Patient referral management</p>
        </div>
        {canCreate && (
          <button
            onClick={() => { setForm(EMPTY_FORM); setCreateError(''); setShowCreate(true); }}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />New Referral
          </button>
        )}
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1">
        {STATUS_TABS.map((s) => (
          <button
            key={s}
            onClick={() => { setTab(s); setPage(1); }}
            className={`flex-shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === s ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-12"><LoadingSpinner size="md" /></div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {['Patient', 'From', 'To', 'Type', 'Urgency', 'Status', 'Date', 'Actions'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {referrals.map((ref) => (
                  <tr key={ref.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-900">{ref.patient_name}</p>
                      {ref.mrn && <p className="text-xs text-gray-400 font-mono">{ref.mrn}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                      {ref.from_doctor_name}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {ref.to_doctor_name || ref.to_location_name || ref.to_facility_name || '—'}
                      {ref.specialty && <span className="ml-1 text-xs text-gray-400">({ref.specialty})</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                        {ref.referral_type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${URGENCY_COLOURS[ref.urgency]}`}>
                        {ref.urgency}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOURS[ref.status]}`}>
                        {ref.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-400">
                      {formatDateTime(ref.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {canUpdate && ref.status === 'Pending' && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => openStatusModal(ref, 'Accepted')}
                            className="rounded-lg bg-green-100 px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-200"
                          >Accept</button>
                          <button
                            onClick={() => openStatusModal(ref, 'Rejected')}
                            className="rounded-lg bg-red-100 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-200"
                          >Reject</button>
                        </div>
                      )}
                      {canUpdate && ref.status === 'Accepted' && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => openStatusModal(ref, 'Completed')}
                            className="rounded-lg bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-200"
                          >Complete</button>
                          <button
                            onClick={() => openStatusModal(ref, 'Cancelled')}
                            className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200"
                          >Cancel</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {referrals.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-sm text-gray-500">
                      No referrals found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3">
              <p className="text-sm text-gray-500">Page {page} of {totalPages}</p>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                  className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />Prev
                </button>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                >
                  Next<ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Referral Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl my-4">
            <div className="border-b border-gray-100 px-6 py-4 flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-gray-900">New Referral</h2>
            </div>
            <form onSubmit={handleCreate} className="space-y-4 px-6 py-5">
              {createError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{createError}</p>
              )}

              {/* Referral type toggle */}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Referral Type</label>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  {(['Internal', 'External'] as const).map((t) => (
                    <button
                      key={t} type="button"
                      onClick={() => setForm((f) => ({ ...f, referral_type: t }))}
                      className={`flex-1 py-2 text-sm font-medium transition-colors ${
                        form.referral_type === t ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Patient ID <span className="text-red-500">*</span></label>
                  <input type="number" required value={form.patient_id}
                    onChange={(e) => setForm((f) => ({ ...f, patient_id: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Urgency</label>
                  <select value={form.urgency}
                    onChange={(e) => setForm((f) => ({ ...f, urgency: e.target.value as ReferralUrgency }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option>Routine</option>
                    <option>Urgent</option>
                    <option>Emergency</option>
                  </select>
                </div>
              </div>

              {form.referral_type === 'Internal' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">To Doctor ID</label>
                    <input type="number" value={form.to_doctor_id}
                      onChange={(e) => setForm((f) => ({ ...f, to_doctor_id: e.target.value }))}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">To Location ID</label>
                    <input type="number" value={form.to_location_id}
                      onChange={(e) => setForm((f) => ({ ...f, to_location_id: e.target.value }))}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Facility Name <span className="text-red-500">*</span></label>
                  <input type="text" required={form.referral_type === 'External'} value={form.to_facility_name}
                    onChange={(e) => setForm((f) => ({ ...f, to_facility_name: e.target.value }))}
                    placeholder="Name of external facility"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Specialty</label>
                <input type="text" value={form.specialty}
                  onChange={(e) => setForm((f) => ({ ...f, specialty: e.target.value }))}
                  placeholder="e.g. Cardiology"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Reason <span className="text-red-500">*</span></label>
                <textarea required rows={3} value={form.reason}
                  onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Clinical Summary</label>
                <textarea rows={2} value={form.clinical_summary}
                  onChange={(e) => setForm((f) => ({ ...f, clinical_summary: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >Cancel</button>
                <button type="submit" disabled={creating}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Referral'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status Update Modal */}
      {statusRef && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Update Referral Status</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {statusRef.patient_name} — {newStatus}
              </p>
            </div>
            <form onSubmit={handleStatusUpdate} className="space-y-4 px-6 py-5">
              {updateError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{updateError}</p>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Response Notes</label>
                <textarea rows={3} value={respNotes}
                  onChange={(e) => setRespNotes(e.target.value)}
                  placeholder="Optional notes..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setStatusRef(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >Cancel</button>
                <button type="submit" disabled={updating}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {updating ? 'Saving...' : `Mark ${newStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
