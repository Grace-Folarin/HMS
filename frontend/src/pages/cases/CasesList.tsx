import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  FolderOpen, Plus, RefreshCw, Search, ChevronRight,
  AlertTriangle, Clock, CheckCircle2,
} from 'lucide-react';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { casesApi } from '../../api/cases';
import { patientsApi } from '../../api/patients';
import { useAppSelector } from '../../store/hooks';
import { formatDate } from '../../utils/formatters';
import type { Case, CaseStatus, CasePriority, CaseType, Patient } from '../../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_FILTERS: Array<CaseStatus | 'All'> = [
  'All', 'Active', 'Under Investigation', 'Awaiting Test Results',
  'Pending Review', 'Resolved', 'Referred', 'Closed',
];

const CASE_TYPES: CaseType[] = [
  'Diagnosis Confirmation', 'Differential Diagnosis', 'Chronic Management', 'Post-operative', 'Other',
];

const LIMIT = 20;

// ─── Badge helpers ────────────────────────────────────────────────────────────

function statusBadge(status: CaseStatus) {
  const cfg: Record<CaseStatus, string> = {
    'Active':                'bg-blue-50 text-blue-700 border border-blue-200',
    'Under Investigation':   'bg-purple-50 text-purple-700 border border-purple-200',
    'Awaiting Test Results': 'bg-amber-50 text-amber-700 border border-amber-200',
    'Pending Review':        'bg-orange-50 text-orange-700 border border-orange-200',
    'Resolved':              'bg-green-50 text-green-700 border border-green-200',
    'Referred':              'bg-teal-50 text-teal-700 border border-teal-200',
    'Closed':                'bg-gray-100 text-gray-600 border border-gray-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg[status] ?? 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}

function priorityBadge(priority: CasePriority) {
  const cfg: Record<CasePriority, { cls: string; icon: React.ReactNode }> = {
    Routine:  { cls: 'bg-gray-100 text-gray-600',    icon: <Clock className="h-3 w-3" /> },
    Urgent:   { cls: 'bg-amber-100 text-amber-700',  icon: <AlertTriangle className="h-3 w-3" /> },
    Critical: { cls: 'bg-red-100 text-red-700',      icon: <AlertTriangle className="h-3 w-3" /> },
  };
  const c = cfg[priority];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${c.cls}`}>
      {c.icon}{priority}
    </span>
  );
}

// ─── Create Case Form ─────────────────────────────────────────────────────────

interface CreateCaseForm {
  patient_id: string;
  title: string;
  case_type: CaseType;
  priority: CasePriority;
  initial_symptoms: string;
  preliminary_assessment: string;
  investigation_plan: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CasesList() {
  const { user } = useAppSelector((s) => s.auth);
  const canCreate = ['Doctor', 'LocationAdmin', 'SuperAdmin'].includes(user?.role ?? '');

  const [cases, setCases]           = useState<Case[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]           = useState(0);
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<CasePriority | 'All'>('All');
  const [search, setSearch]         = useState('');

  // Modal
  const [showModal, setShowModal]   = useState(false);
  const [patients, setPatients]     = useState<Patient[]>([]);
  const [dropLoading, setDropLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateCaseForm>({
    defaultValues: { case_type: 'Differential Diagnosis', priority: 'Routine' },
  });

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchCases = useCallback(async (p: number = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await casesApi.list({
        page: p,
        limit: LIMIT,
        status:   statusFilter !== 'All'   ? statusFilter   : undefined,
        priority: priorityFilter !== 'All' ? priorityFilter : undefined,
      });
      setCases(res.data);
      setPage(res.pagination.page);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load cases.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter]);

  useEffect(() => { fetchCases(1); }, [fetchCases]);

  // Load patients for modal
  useEffect(() => {
    if (!showModal) return;
    setDropLoading(true);
    patientsApi.list({ limit: 200 })
      .then((res) => setPatients(res.data))
      .catch(() => {})
      .finally(() => setDropLoading(false));
  }, [showModal]);

  // ── Filtered results (client-side name search) ─────────────────────────────

  const displayedCases = search.trim()
    ? cases.filter((c) =>
        (c.patient_name ?? '').toLowerCase().includes(search.toLowerCase()) ||
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.case_number.toLowerCase().includes(search.toLowerCase())
      )
    : cases;

  // ── Create ─────────────────────────────────────────────────────────────────

  const onSubmit = async (data: CreateCaseForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const newCase = await casesApi.create({
        patient_id:             Number(data.patient_id),
        title:                  data.title.trim(),
        case_type:              data.case_type,
        priority:               data.priority,
        initial_symptoms:       data.initial_symptoms.trim(),
        preliminary_assessment: data.preliminary_assessment.trim() || undefined,
        investigation_plan:     data.investigation_plan.trim() || undefined,
      });
      setShowModal(false);
      reset();
      // Navigate to the new case detail
      window.location.href = `/cases/${newCase.data.id}`;
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message ?? 'Failed to open case.');
    } finally {
      setSubmitting(false);
    }
  };

  const daysOpen = (createdAt: string) => {
    const diff = Date.now() - new Date(createdAt).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Cases</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {loading ? 'Loading…' : `${total} case${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => { reset({ case_type: 'Differential Diagnosis', priority: 'Routine' }); setSubmitError(null); setShowModal(true); }}
            className="flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />Open Case
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by patient, title, case #…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as CasePriority | 'All')}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="All">All Priorities</option>
          <option value="Routine">Routine</option>
          <option value="Urgent">Urgent</option>
          <option value="Critical">Critical</option>
        </select>
      </div>

      {/* Status tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200 overflow-x-auto">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s as CaseStatus | 'All')}
            className={
              'whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors ' +
              (statusFilter === s
                ? 'border-b-2 border-blue-600 text-blue-600'
                : 'text-gray-500 hover:text-gray-700')
            }
          >
            {s}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorMessage message={error} onRetry={() => fetchCases(page)} />
      ) : displayedCases.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-20 text-center shadow-sm">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <FolderOpen className="h-8 w-8 text-gray-400" />
          </div>
          <p className="text-sm font-semibold text-gray-600">No cases found</p>
          <p className="max-w-xs text-xs text-gray-400">
            {search ? 'No cases match your search.' : 'Open a case to start tracking complex patient conditions.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="divide-y divide-gray-100">
            {displayedCases.map((c) => (
              <Link
                key={c.id}
                to={`/cases/${c.id}`}
                className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-gray-50"
              >
                {/* Priority indicator */}
                <div className={`h-10 w-1.5 flex-shrink-0 rounded-full ${
                  c.priority === 'Critical' ? 'bg-red-500' :
                  c.priority === 'Urgent'   ? 'bg-amber-500' :
                  'bg-gray-300'
                }`} />

                {/* Main info */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-gray-900 truncate">{c.title}</p>
                    {statusBadge(c.status)}
                    {priorityBadge(c.priority)}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500">
                    <span className="font-mono text-gray-400">{c.case_number}</span>
                    <span>Patient: <span className="font-medium text-gray-700">{c.patient_name ?? '—'}</span></span>
                    <span>Dr. {c.doctor_name ?? '—'}</span>
                    <span>{c.case_type}</span>
                    <span className={daysOpen(c.created_at) > 14 ? 'font-medium text-amber-600' : ''}>
                      {daysOpen(c.created_at) === 0 ? 'Opened today' : `${daysOpen(c.created_at)}d open`}
                    </span>
                  </div>
                </div>

                {/* Resolved indicator */}
                <div className="flex-shrink-0">
                  {c.status === 'Resolved' || c.status === 'Closed' ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  )}
                </div>
              </Link>
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={(p) => fetchCases(p)} />
        </div>
      )}

      {/* ── Create Case Modal ──────────────────────────────────────────────────── */}
      <Modal
        isOpen={showModal}
        onClose={() => { if (!submitting) { setShowModal(false); reset(); }}}
        title="Open New Case"
        size="lg"
      >
        {dropLoading ? <PageLoader /> : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>}

            {/* Patient */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Patient <span className="text-red-500">*</span></label>
              <select {...register('patient_id', { required: 'Patient is required' })} className={errors.patient_id ? 'input-field border-red-300' : 'input-field'}>
                <option value="">Select patient…</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} — {p.mrn}</option>)}
              </select>
              {errors.patient_id && <p className="mt-1 text-xs text-red-600">{errors.patient_id.message}</p>}
            </div>

            {/* Title */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Case Title <span className="text-red-500">*</span></label>
              <input
                type="text"
                placeholder="e.g. Chronic Abdominal Pain Investigation"
                {...register('title', { required: 'Title is required', minLength: { value: 3, message: 'Minimum 3 characters' } })}
                className={errors.title ? 'input-field border-red-300' : 'input-field'}
              />
              {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
            </div>

            {/* Type + Priority */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Case Type</label>
                <select {...register('case_type')} className="input-field">
                  {CASE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Priority</label>
                <select {...register('priority')} className="input-field">
                  <option value="Routine">Routine</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            </div>

            {/* Initial Symptoms */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Initial Symptoms / Chief Complaint <span className="text-red-500">*</span></label>
              <textarea
                rows={3}
                placeholder="Describe the presenting symptoms and chief complaint…"
                {...register('initial_symptoms', { required: 'Initial symptoms are required', minLength: { value: 3, message: 'Minimum 3 characters' } })}
                className={errors.initial_symptoms ? 'input-field border-red-300 resize-none' : 'input-field resize-none'}
              />
              {errors.initial_symptoms && <p className="mt-1 text-xs text-red-600">{errors.initial_symptoms.message}</p>}
            </div>

            {/* Preliminary Assessment */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Preliminary Assessment (optional)</label>
              <textarea rows={2} placeholder="Initial clinical impression…" {...register('preliminary_assessment')} className="input-field resize-none" />
            </div>

            {/* Investigation Plan */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Investigation Plan (optional)</label>
              <textarea rows={2} placeholder="Planned tests, consultations, follow-ups…" {...register('investigation_plan')} className="input-field resize-none" />
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button type="button" onClick={() => setShowModal(false)} disabled={submitting} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
                {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Opening…</> : <><FolderOpen className="h-4 w-4" />Open Case</>}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
