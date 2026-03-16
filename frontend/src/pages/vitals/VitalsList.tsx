import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Activity, Plus, Search } from 'lucide-react';
import { vitalsApi } from '../../api/vitals';
import { admissionsApi } from '../../api/admissions';
import { useAppSelector } from '../../store/hooks';
import type { VitalSigns, Admission } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { triageBadge } from '../../components/Badge';
import { formatDateTime } from '../../utils/formatters';

type VitalsForm = {
  temperature: string;
  pulse: string;
  respiration_rate: string;
  systolic_bp: string;
  diastolic_bp: string;
  spo2: string;
  weight: string;
  height: string;
  pain_score: string;
  notes: string;
};

const inputCls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500';
const labelCls = 'mb-1 block text-sm font-medium text-gray-700';

export default function VitalsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [filteredAdmissions, setFilteredAdmissions] = useState<Admission[]>([]);
  const [admissionsSearch, setAdmissionsSearch] = useState('');
  const [admissionsLoading, setAdmissionsLoading] = useState(true);
  const [admissionsError, setAdmissionsError] = useState('');

  const [selected, setSelected] = useState<Admission | null>(null);
  const [vitals, setVitals] = useState<VitalSigns[]>([]);
  const [vitalsLoading, setVitalsLoading] = useState(false);
  const [vitalsError, setVitalsError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const { register, handleSubmit, reset } = useForm<VitalsForm>();

  const loadAdmissions = useCallback(async () => {
    try {
      setAdmissionsLoading(true);
      setAdmissionsError('');
      const res = await admissionsApi.list({
        status: 'Admitted',
        limit: 50,
        location_id: user?.location_id ?? undefined,
      });
      setAdmissions(res.data);
      setFilteredAdmissions(res.data);
    } catch (err: unknown) {
      setAdmissionsError((err as Error).message || 'Failed to load admissions');
    } finally {
      setAdmissionsLoading(false);
    }
  }, [user?.location_id]);

  useEffect(() => { loadAdmissions(); }, [loadAdmissions]);

  useEffect(() => {
    const q = admissionsSearch.toLowerCase();
    setFilteredAdmissions(
      admissions.filter((a) =>
        !q ||
        (a.patient_name ?? '').toLowerCase().includes(q) ||
        (a.ward ?? '').toLowerCase().includes(q)
      )
    );
  }, [admissionsSearch, admissions]);

  const loadVitals = useCallback(async (admissionId: number) => {
    try {
      setVitalsLoading(true);
      setVitalsError('');
      const res = await vitalsApi.getByAdmission(admissionId);
      setVitals(res.data);
    } catch (err: unknown) {
      setVitalsError((err as Error).message || 'Failed to load vitals');
    } finally {
      setVitalsLoading(false);
    }
  }, []);

  const selectAdmission = (admission: Admission) => {
    setSelected(admission);
    loadVitals(admission.id);
  };

  const onSubmit = async (data: VitalsForm) => {
    if (!selected) return;
    try {
      setSaving(true);
      setFormError('');
      const payload = {
        temperature: data.temperature ? Number(data.temperature) : null,
        pulse: data.pulse ? Number(data.pulse) : null,
        respiration_rate: data.respiration_rate ? Number(data.respiration_rate) : null,
        systolic_bp: data.systolic_bp ? Number(data.systolic_bp) : null,
        diastolic_bp: data.diastolic_bp ? Number(data.diastolic_bp) : null,
        spo2: data.spo2 ? Number(data.spo2) : null,
        weight: data.weight ? Number(data.weight) : null,
        height: data.height ? Number(data.height) : null,
        pain_score: data.pain_score ? Number(data.pain_score) : null,
        notes: data.notes || null,
      };
      await vitalsApi.create(selected.id, payload);
      setShowModal(false);
      reset();
      loadVitals(selected.id);
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to record vitals');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-0 -m-8">
      {/* Left Panel - Admissions List */}
      <div className="flex w-80 flex-shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-4">
          <h2 className="font-semibold text-gray-900">Active Admissions</h2>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search patient or ward..."
              value={admissionsSearch}
              onChange={(e) => setAdmissionsSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {admissionsLoading ? (
            <div className="p-4 text-center text-sm text-gray-500">Loading…</div>
          ) : admissionsError ? (
            <div className="p-4 text-center text-sm text-red-600">{admissionsError}</div>
          ) : filteredAdmissions.length === 0 ? (
            <div className="p-4 text-center text-sm text-gray-500">No active admissions found.</div>
          ) : (
            filteredAdmissions.map((a) => (
              <button
                key={a.id}
                onClick={() => selectAdmission(a)}
                className={`w-full border-b border-gray-100 p-3 text-left transition-colors hover:bg-gray-50 ${
                  selected?.id === a.id ? 'border-l-4 border-l-blue-500 bg-blue-50' : ''
                }`}
              >
                <p className="font-medium text-gray-900">{a.patient_name ?? `Admission #${a.id}`}</p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {a.ward ? `${a.ward}${a.bed_number ? ` · Bed ${a.bed_number}` : ''}` : 'No ward assigned'}
                </p>
                <div className="mt-1">{triageBadge(a.triage_level)}</div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Panel - Vitals */}
      <div className="flex flex-1 flex-col overflow-hidden bg-gray-50">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-gray-400">
            <Activity className="mb-3 h-12 w-12" />
            <p className="text-lg font-medium">Select an admission to view vitals</p>
            <p className="mt-1 text-sm">Choose a patient from the list on the left</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  {selected.patient_name ?? `Admission #${selected.id}`}
                </h1>
                <p className="text-sm text-gray-500">Vitals Record</p>
              </div>
              <button
                onClick={() => { setShowModal(true); setFormError(''); reset(); }}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Record Vitals
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {vitalsLoading ? (
                <PageLoader />
              ) : vitalsError ? (
                <ErrorMessage message={vitalsError} onRetry={() => loadVitals(selected.id)} />
              ) : vitals.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-white py-12 text-center text-sm text-gray-500">
                  No vitals recorded yet. Click "Record Vitals" to add the first entry.
                </div>
              ) : (
                <div className="space-y-4">
                  {vitals.map((v) => (
                    <div key={v.id} className="rounded-xl border border-gray-200 bg-white p-5">
                      <div className="mb-4 flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-900">
                          {formatDateTime(v.recorded_at)}
                        </span>
                        <span className="text-sm text-gray-500">
                          Recorded by: {v.recorded_by_name ?? `User #${v.recorded_by}`}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
                        {v.temperature != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Temperature</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.temperature}°C</p>
                          </div>
                        )}
                        {v.pulse != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Pulse</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.pulse} bpm</p>
                          </div>
                        )}
                        {v.respiration_rate != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Resp. Rate</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.respiration_rate}/min</p>
                          </div>
                        )}
                        {(v.systolic_bp != null || v.diastolic_bp != null) && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Blood Pressure</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">
                              {v.systolic_bp ?? '–'}/{v.diastolic_bp ?? '–'} mmHg
                            </p>
                          </div>
                        )}
                        {v.spo2 != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">SpO2</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.spo2}%</p>
                          </div>
                        )}
                        {v.weight != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Weight</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.weight} kg</p>
                          </div>
                        )}
                        {v.height != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Height</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.height} cm</p>
                          </div>
                        )}
                        {v.pain_score != null && (
                          <div className="rounded-lg bg-gray-50 p-3">
                            <p className="text-xs text-gray-500">Pain Score</p>
                            <p className="mt-1 text-lg font-semibold text-gray-900">{v.pain_score}/10</p>
                          </div>
                        )}
                      </div>
                      {v.notes && (
                        <p className="mt-3 text-sm text-gray-600">
                          <span className="font-medium">Notes:</span> {v.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Record Vitals Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Record Vital Signs" size="xl">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Temperature (°C)</label>
              <input type="number" step="0.1" className={inputCls} {...register('temperature')} placeholder="e.g. 36.6" />
            </div>
            <div>
              <label className={labelCls}>Pulse (bpm)</label>
              <input type="number" className={inputCls} {...register('pulse')} placeholder="e.g. 72" />
            </div>
            <div>
              <label className={labelCls}>Respiration Rate (/min)</label>
              <input type="number" className={inputCls} {...register('respiration_rate')} placeholder="e.g. 16" />
            </div>
            <div>
              <label className={labelCls}>SpO2 (%)</label>
              <input type="number" step="0.1" className={inputCls} {...register('spo2')} placeholder="e.g. 98" />
            </div>
            <div>
              <label className={labelCls}>Systolic BP (mmHg)</label>
              <input type="number" className={inputCls} {...register('systolic_bp')} placeholder="e.g. 120" />
            </div>
            <div>
              <label className={labelCls}>Diastolic BP (mmHg)</label>
              <input type="number" className={inputCls} {...register('diastolic_bp')} placeholder="e.g. 80" />
            </div>
            <div>
              <label className={labelCls}>Weight (kg)</label>
              <input type="number" step="0.1" className={inputCls} {...register('weight')} placeholder="e.g. 70" />
            </div>
            <div>
              <label className={labelCls}>Height (cm)</label>
              <input type="number" step="0.1" className={inputCls} {...register('height')} placeholder="e.g. 170" />
            </div>
            <div>
              <label className={labelCls}>Pain Score (0–10)</label>
              <input type="number" min="0" max="10" className={inputCls} {...register('pain_score')} placeholder="0–10" />
            </div>
          </div>
          <div>
            <label className={labelCls}>Notes</label>
            <textarea rows={3} className={inputCls} {...register('notes')} placeholder="Additional observations…" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Record Vitals'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
