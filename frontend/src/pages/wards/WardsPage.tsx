import { useEffect, useState, useCallback } from 'react';
import {
  BedDouble, ChevronDown, ChevronRight, Plus, Edit,
  RefreshCw, Power, PowerOff,
} from 'lucide-react';
import { wardsApi } from '../../api/wards';
import { useAppSelector } from '../../store/hooks';
import type { Ward, Bed, BedStatus, WardType } from '../../types';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';

const BED_COLOURS: Record<BedStatus, string> = {
  Available:   'bg-green-100  border-green-300  text-green-700',
  Occupied:    'bg-red-100    border-red-300    text-red-700',
  Maintenance: 'bg-yellow-100 border-yellow-300 text-yellow-700',
  Reserved:    'bg-blue-100   border-blue-300   text-blue-700',
};

const WARD_TYPES: WardType[] = ['General', 'ICU', 'Maternity', 'Paediatrics', 'Surgery', 'Emergency', 'Private', 'Other'];

interface WardForm { name: string; code: string; type: WardType; total_beds: string }
const EMPTY_WARD_FORM: WardForm = { name: '', code: '', type: 'General', total_beds: '0' };

export default function WardsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const isAdmin = user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin';
  const isClinical = isAdmin || user?.role === 'Nurse' || user?.role === 'Doctor' || user?.role === 'Receptionist';

  const [wards, setWards]     = useState<Ward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  // Expanded wards → beds map
  const [expanded, setExpanded]   = useState<Set<number>>(new Set());
  const [beds, setBeds]           = useState<Record<number, Bed[]>>({});
  const [bedLoading, setBedLoading] = useState<Set<number>>(new Set());

  // Ward modal
  const [showWardModal, setShowWardModal]   = useState(false);
  const [editingWard, setEditingWard]       = useState<Ward | null>(null);
  const [wardForm, setWardForm]             = useState<WardForm>(EMPTY_WARD_FORM);
  const [wardSaving, setWardSaving]         = useState(false);
  const [wardFormError, setWardFormError]   = useState('');

  // Bed modal
  const [showBedModal, setShowBedModal]     = useState(false);
  const [bedWardId, setBedWardId]           = useState<number | null>(null);
  const [bedNumber, setBedNumber]           = useState('');
  const [bedNotes, setBedNotes]             = useState('');
  const [bedSaving, setBedSaving]           = useState(false);
  const [bedFormError, setBedFormError]     = useState('');

  const loadWards = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await wardsApi.list({ limit: 100 });
      setWards(res.data as unknown as Ward[]);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load wards');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadWards(); }, [loadWards]);

  async function toggleExpand(wardId: number) {
    const next = new Set(expanded);
    if (next.has(wardId)) {
      next.delete(wardId);
      setExpanded(next);
      return;
    }
    next.add(wardId);
    setExpanded(next);
    // Fetch beds if not yet loaded
    if (!beds[wardId]) {
      setBedLoading((s) => new Set(s).add(wardId));
      try {
        const res = await wardsApi.listBeds(wardId);
        setBeds((prev) => ({ ...prev, [wardId]: res.data as unknown as Bed[] }));
      } catch {
        // silently handle
      } finally {
        setBedLoading((s) => { const ns = new Set(s); ns.delete(wardId); return ns; });
      }
    }
  }

  async function refreshBeds(wardId: number) {
    setBedLoading((s) => new Set(s).add(wardId));
    try {
      const res = await wardsApi.listBeds(wardId);
      setBeds((prev) => ({ ...prev, [wardId]: res.data as unknown as Bed[] }));
    } catch { /* ignore */ } finally {
      setBedLoading((s) => { const ns = new Set(s); ns.delete(wardId); return ns; });
    }
  }

  // ── Ward modal ────────────────────────────────────────────────────────────
  function openCreateWard() {
    setEditingWard(null);
    setWardForm(EMPTY_WARD_FORM);
    setWardFormError('');
    setShowWardModal(true);
  }

  function openEditWard(w: Ward) {
    setEditingWard(w);
    setWardForm({ name: w.name, code: w.code, type: w.type, total_beds: String(w.total_beds) });
    setWardFormError('');
    setShowWardModal(true);
  }

  async function handleWardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWardSaving(true);
    setWardFormError('');
    try {
      const payload = { ...wardForm, total_beds: parseInt(wardForm.total_beds, 10) };
      if (editingWard) {
        await wardsApi.update(editingWard.id, payload);
      } else {
        await wardsApi.create(payload);
      }
      setShowWardModal(false);
      loadWards();
    } catch (err: unknown) {
      setWardFormError((err as Error).message || 'Save failed');
    } finally {
      setWardSaving(false);
    }
  }

  async function handleToggleWard(w: Ward) {
    try {
      if (w.is_active) { await wardsApi.deactivate(w.id); } else { await wardsApi.activate(w.id); }
      loadWards();
    } catch (err: unknown) {
      alert((err as Error).message);
    }
  }

  // ── Bed modal ─────────────────────────────────────────────────────────────
  function openAddBed(wardId: number) {
    setBedWardId(wardId);
    setBedNumber('');
    setBedNotes('');
    setBedFormError('');
    setShowBedModal(true);
  }

  async function handleBedSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bedWardId) return;
    setBedSaving(true);
    setBedFormError('');
    try {
      await wardsApi.createBed(bedWardId, { bed_number: bedNumber, notes: bedNotes || undefined });
      setShowBedModal(false);
      refreshBeds(bedWardId);
      loadWards(); // refresh counts
    } catch (err: unknown) {
      setBedFormError((err as Error).message || 'Save failed');
    } finally {
      setBedSaving(false);
    }
  }

  async function handleReleaseBed(bed: Bed) {
    try {
      await wardsApi.releaseBed(bed.id);
      refreshBeds(bed.ward_id);
    } catch (err: unknown) {
      alert((err as Error).message);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  );
  if (error) return <ErrorMessage message={error} onRetry={loadWards} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Wards & Beds</h1>
          <p className="text-sm text-gray-500">{wards.length} ward{wards.length !== 1 ? 's' : ''}</p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreateWard}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />Add Ward
          </button>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {(Object.keys(BED_COLOURS) as BedStatus[]).map((s) => (
          <span key={s} className={`rounded-full border px-3 py-0.5 text-xs font-medium ${BED_COLOURS[s]}`}>
            {s}
          </span>
        ))}
      </div>

      {/* Ward list */}
      <div className="space-y-4">
        {wards.map((ward) => (
          <div key={ward.id} className={`rounded-xl border bg-white shadow-sm ${ward.is_active ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}>
            {/* Ward header */}
            <div
              className="flex cursor-pointer items-center gap-3 px-5 py-4 select-none"
              onClick={() => toggleExpand(ward.id)}
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50">
                <BedDouble className="h-5 w-5 text-indigo-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-gray-900">{ward.name}</p>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-mono text-gray-500">{ward.code}</span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-600">{ward.type}</span>
                  {!ward.is_active && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">Inactive</span>
                  )}
                </div>
                <p className="text-xs text-gray-400">
                  {ward.available_count} available · {ward.occupied_count} occupied · {ward.bed_count} total
                </p>
              </div>

              {/* Admin actions */}
              {isAdmin && (
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => openEditWard(ward)}
                    className="flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleToggleWard(ward)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs ${ward.is_active ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-green-200 text-green-600 hover:bg-green-50'}`}
                  >
                    {ward.is_active ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => openAddBed(ward.id)}
                    className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />Bed
                  </button>
                </div>
              )}

              {expanded.has(ward.id) ? (
                <ChevronDown className="h-4 w-4 text-gray-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-gray-400" />
              )}
            </div>

            {/* Bed grid */}
            {expanded.has(ward.id) && (
              <div className="border-t border-gray-100 px-5 py-4">
                {bedLoading.has(ward.id) ? (
                  <div className="flex items-center justify-center py-6">
                    <LoadingSpinner size="sm" />
                  </div>
                ) : (beds[ward.id]?.length ?? 0) === 0 ? (
                  <p className="py-4 text-center text-sm text-gray-400">No beds yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {(beds[ward.id] ?? []).map((bed) => (
                      <div
                        key={bed.id}
                        className={`relative flex min-w-[110px] flex-col rounded-lg border p-3 text-xs ${BED_COLOURS[bed.status]}`}
                      >
                        <span className="font-semibold">{bed.bed_number}</span>
                        <span className="mt-0.5 text-[11px] opacity-80">{bed.status}</span>
                        {bed.patient_name && (
                          <span className="mt-1 truncate text-[11px] font-medium max-w-[100px]">{bed.patient_name}</span>
                        )}
                        {isClinical && bed.status === 'Occupied' && bed.current_admission_id && (
                          <button
                            onClick={() => handleReleaseBed(bed)}
                            className="mt-2 flex items-center gap-1 rounded border border-current px-1.5 py-0.5 text-[10px] hover:opacity-70"
                          >
                            <RefreshCw className="h-2.5 w-2.5" />Release
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {wards.length === 0 && (
          <div className="py-12 text-center text-sm text-gray-500">No wards found.</div>
        )}
      </div>

      {/* Ward Modal */}
      {showWardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingWard ? 'Edit Ward' : 'Add Ward'}
              </h2>
            </div>
            <form onSubmit={handleWardSubmit} className="space-y-4 px-6 py-5">
              {wardFormError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{wardFormError}</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Ward Name <span className="text-red-500">*</span></label>
                  <input
                    type="text" required value={wardForm.name}
                    onChange={(e) => setWardForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="General Ward A"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Code <span className="text-red-500">*</span></label>
                  <input
                    type="text" required value={wardForm.code}
                    onChange={(e) => setWardForm((f) => ({ ...f, code: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="GWA"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Type</label>
                  <select
                    value={wardForm.type}
                    onChange={(e) => setWardForm((f) => ({ ...f, type: e.target.value as WardType }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {WARD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Total Beds</label>
                  <input
                    type="number" min={0} max={500}
                    value={wardForm.total_beds}
                    onChange={(e) => setWardForm((f) => ({ ...f, total_beds: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button" onClick={() => setShowWardModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >Cancel</button>
                <button
                  type="submit" disabled={wardSaving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {wardSaving ? 'Saving...' : editingWard ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bed Modal */}
      {showBedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Add Bed</h2>
            </div>
            <form onSubmit={handleBedSubmit} className="space-y-4 px-6 py-5">
              {bedFormError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{bedFormError}</p>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Bed Number <span className="text-red-500">*</span></label>
                <input
                  type="text" required value={bedNumber}
                  onChange={(e) => setBedNumber(e.target.value)}
                  placeholder="e.g. A01"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Notes</label>
                <input
                  type="text" value={bedNotes}
                  onChange={(e) => setBedNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button" onClick={() => setShowBedModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >Cancel</button>
                <button
                  type="submit" disabled={bedSaving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {bedSaving ? 'Adding...' : 'Add Bed'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
