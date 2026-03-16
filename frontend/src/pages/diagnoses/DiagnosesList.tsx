import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Stethoscope, Plus, Search, CheckCircle } from 'lucide-react';
import { diagnosesApi } from '../../api/diagnoses';
import { admissionsApi } from '../../api/admissions';
import { useAppSelector } from '../../store/hooks';
import type { Diagnosis, Admission, DiagnosisType } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Badge, triageBadge } from '../../components/Badge';
import { formatDateTime } from '../../utils/formatters';

type DiagnosisForm = {
  description: string;
  diagnosis_type: DiagnosisType;
  icd10_code: string;
  consultation_notes: string;
  treatment_plan: string;
};

const inputCls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500';
const labelCls = 'mb-1 block text-sm font-medium text-gray-700';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'default' | 'purple';

function typeBadge(type: string) {
  const map: Record<string, BadgeVariant> = {
    Primary: 'info',
    Secondary: 'purple',
    Tertiary: 'default',
    Differential: 'warning',
  };
  return <Badge variant={map[type] ?? 'default'}>{type}</Badge>;
}

function statusBadge(status: string) {
  const map: Record<string, BadgeVariant> = {
    Provisional: 'warning',
    Confirmed: 'success',
    'Ruled Out': 'danger',
  };
  return <Badge variant={map[status] ?? 'default'}>{status}</Badge>;
}

export default function DiagnosesPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [filteredAdmissions, setFilteredAdmissions] = useState<Admission[]>([]);
  const [admissionsSearch, setAdmissionsSearch] = useState('');
  const [admissionsLoading, setAdmissionsLoading] = useState(true);
  const [admissionsError, setAdmissionsError] = useState('');

  const [selected, setSelected] = useState<Admission | null>(null);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [diagnosesLoading, setDiagnosesLoading] = useState(false);
  const [diagnosesError, setDiagnosesError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<DiagnosisForm>({
    defaultValues: { diagnosis_type: 'Primary' },
  });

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

  const loadDiagnoses = useCallback(async (admissionId: number) => {
    try {
      setDiagnosesLoading(true);
      setDiagnosesError('');
      const res = await diagnosesApi.getByAdmission(admissionId);
      setDiagnoses(res.data);
    } catch (err: unknown) {
      setDiagnosesError((err as Error).message || 'Failed to load diagnoses');
    } finally {
      setDiagnosesLoading(false);
    }
  }, []);

  const selectAdmission = (admission: Admission) => {
    setSelected(admission);
    loadDiagnoses(admission.id);
  };

  const onSubmit = async (data: DiagnosisForm) => {
    if (!selected) return;
    try {
      setSaving(true);
      setFormError('');
      await diagnosesApi.create({
        admission_id: selected.id,
        description: data.description,
        diagnosis_type: data.diagnosis_type,
        icd10_code: data.icd10_code || undefined,
        consultation_notes: data.consultation_notes || undefined,
        treatment_plan: data.treatment_plan || undefined,
      });
      setShowModal(false);
      reset({ diagnosis_type: 'Primary' });
      loadDiagnoses(selected.id);
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to add diagnosis');
    } finally {
      setSaving(false);
    }
  };

  const confirmDiagnosis = async (id: number) => {
    try {
      setConfirmingId(id);
      await diagnosesApi.confirm(id);
      if (selected) loadDiagnoses(selected.id);
    } catch {
      // silently fail - refresh anyway
      if (selected) loadDiagnoses(selected.id);
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-0 -m-8">
      {/* Left Panel */}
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

      {/* Right Panel */}
      <div className="flex flex-1 flex-col overflow-hidden bg-gray-50">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-gray-400">
            <Stethoscope className="mb-3 h-12 w-12" />
            <p className="text-lg font-medium">Select an admission to view diagnoses</p>
            <p className="mt-1 text-sm">Choose a patient from the list on the left</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  {selected.patient_name ?? `Admission #${selected.id}`}
                </h1>
                <p className="text-sm text-gray-500">Diagnoses</p>
              </div>
              <button
                onClick={() => { setShowModal(true); setFormError(''); reset({ diagnosis_type: 'Primary' }); }}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Diagnosis
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {diagnosesLoading ? (
                <PageLoader />
              ) : diagnosesError ? (
                <ErrorMessage message={diagnosesError} onRetry={() => loadDiagnoses(selected.id)} />
              ) : diagnoses.length === 0 ? (
                <div className="rounded-xl border border-gray-200 bg-white py-12 text-center text-sm text-gray-500">
                  No diagnoses recorded yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {diagnoses.map((d) => (
                    <div key={d.id} className="rounded-xl border border-gray-200 bg-white p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          {typeBadge(d.diagnosis_type)}
                          {statusBadge(d.status)}
                          {d.icd10_code && (
                            <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs text-gray-600">
                              {d.icd10_code}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-gray-500">{formatDateTime(d.created_at)}</span>
                          {d.status === 'Provisional' && (
                            <button
                              onClick={() => confirmDiagnosis(d.id)}
                              disabled={confirmingId === d.id}
                              className="flex items-center gap-1 rounded-lg bg-green-50 px-3 py-1 text-xs font-medium text-green-700 hover:bg-green-100 disabled:opacity-60"
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              {confirmingId === d.id ? 'Confirming…' : 'Confirm'}
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-3 font-medium text-gray-900">{d.description}</p>
                      {d.doctor_name && (
                        <p className="mt-1 text-xs text-gray-500">Dr. {d.doctor_name}</p>
                      )}
                      {d.consultation_notes && (
                        <div className="mt-3">
                          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Consultation Notes</p>
                          <p className="mt-1 text-sm text-gray-700">{d.consultation_notes}</p>
                        </div>
                      )}
                      {d.treatment_plan && (
                        <div className="mt-3">
                          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Treatment Plan</p>
                          <p className="mt-1 text-sm text-gray-700">{d.treatment_plan}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Add Diagnosis Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Diagnosis" size="xl">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className={labelCls}>Description *</label>
            <textarea
              rows={3}
              className={inputCls}
              placeholder="Enter diagnosis description..."
              {...register('description', { required: 'Description is required' })}
            />
            {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Type *</label>
              <select className={inputCls} {...register('diagnosis_type', { required: true })}>
                <option value="Primary">Primary</option>
                <option value="Secondary">Secondary</option>
                <option value="Tertiary">Tertiary</option>
                <option value="Differential">Differential</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>ICD-10 Code</label>
              <input type="text" className={inputCls} placeholder="e.g. J18.9" {...register('icd10_code')} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Consultation Notes</label>
            <textarea rows={3} className={inputCls} {...register('consultation_notes')} />
          </div>
          <div>
            <label className={labelCls}>Treatment Plan</label>
            <textarea rows={3} className={inputCls} {...register('treatment_plan')} />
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
              {saving ? 'Saving…' : 'Add Diagnosis'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
