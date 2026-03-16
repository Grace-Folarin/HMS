import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Plus, Eye, Search } from 'lucide-react';
import { admissionsApi } from '../../api/admissions';
import { patientsApi } from '../../api/patients';
import { useAppSelector } from '../../store/hooks';
import type { Admission, Patient } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { admissionStatusBadge, triageBadge } from '../../components/Badge';
import { formatDateTime } from '../../utils/formatters';

export default function AdmissionsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAppSelector((s) => s.auth);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientResults, setPatientResults] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<{
    patient_id: number;
    chief_complaint: string;
  }>();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await admissionsApi.list({
        page,
        limit: 15,
        status: statusFilter || undefined,
        location_id: user?.location_id ?? undefined,
      });
      setAdmissions(res.data);
      setTotalPages(res.pagination.totalPages);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load admissions');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, user?.location_id]);

  useEffect(() => { load(); }, [load]);

  // pre-fill patient from query param
  useEffect(() => {
    const pid = searchParams.get('patient_id');
    if (pid) {
      patientsApi.getById(Number(pid)).then((r) => {
        setSelectedPatient(r.data);
        setShowModal(true);
      }).catch(() => {});
    }
  }, [searchParams]);

  const searchPatients = useCallback(async (q: string) => {
    if (!q) { setPatientResults([]); return; }
    try {
      const res = await patientsApi.list({ search: q, limit: 5 });
      setPatientResults(res.data);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchPatients(patientSearch), 300);
    return () => clearTimeout(t);
  }, [patientSearch, searchPatients]);

  const onSubmit = async (data: { chief_complaint: string }) => {
    if (!selectedPatient) { setFormError('Please select a patient'); return; }
    try {
      setSaving(true);
      setFormError('');
      const res = await admissionsApi.create({
        patient_id: selectedPatient.id,
        chief_complaint: data.chief_complaint,
        location_id: user?.location_id ?? 1,
      });
      setShowModal(false);
      reset();
      setSelectedPatient(null);
      setPatientSearch('');
      navigate(`/admissions/${res.data.id}`);
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to create admission');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admissions</h1>
          <p className="mt-1 text-sm text-gray-500">Manage patient admissions</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setFormError(''); reset(); setSelectedPatient(null); setPatientSearch(''); }}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Admission
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        {['', 'Active', 'Discharged', 'Transferred'].map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              statusFilter === s
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {s || 'All'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {loading ? (
          <PageLoader />
        ) : error ? (
          <ErrorMessage message={error} onRetry={load} />
        ) : admissions.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">No admissions found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {['Patient', 'Chief Complaint', 'Triage', 'Ward/Bed', 'Status', 'Admitted', 'Actions'].map((h) => (
                      <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {admissions.map((a) => (
                    <tr key={a.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                        {a.patient_name ?? `Patient #${a.patient_id}`}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-[180px] truncate">{a.chief_complaint}</td>
                      <td className="whitespace-nowrap px-6 py-4">{triageBadge(a.triage_level)}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {a.ward ? `${a.ward}${a.bed_number ? ` / ${a.bed_number}` : ''}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">{admissionStatusBadge(a.status)}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">{formatDateTime(a.admitted_at)}</td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <button
                          onClick={() => navigate(`/admissions/${a.id}`)}
                          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* New Admission Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="New Admission">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Patient search */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Patient *</label>
            {selectedPatient ? (
              <div className="flex items-center justify-between rounded-lg border border-blue-300 bg-blue-50 px-3 py-2">
                <span className="text-sm text-gray-900">
                  {selectedPatient.first_name} {selectedPatient.last_name}{' '}
                  <span className="font-mono text-gray-500">({selectedPatient.mrn})</span>
                </span>
                <button
                  type="button"
                  onClick={() => { setSelectedPatient(null); setPatientSearch(''); }}
                  className="text-xs text-red-600 hover:underline"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search patient by name or MRN..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  className="input-field pl-10"
                />
                {patientResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-10 mt-1 rounded-lg border border-gray-200 bg-white shadow-lg">
                    {patientResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => { setSelectedPatient(p); setPatientResults([]); setPatientSearch(''); }}
                        className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-gray-50"
                      >
                        <span className="font-medium text-gray-900">{p.first_name} {p.last_name}</span>
                        <span className="font-mono text-gray-400 text-xs">{p.mrn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Chief Complaint *</label>
            <textarea
              rows={3}
              className="input-field resize-none"
              placeholder="Describe the presenting complaint..."
              {...register('chief_complaint', { required: 'Required' })}
            />
            {errors.chief_complaint && <p className="mt-1 text-xs text-red-600">{errors.chief_complaint.message}</p>}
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
              {saving ? 'Creating…' : 'Create Admission'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
