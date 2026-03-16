import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, Plus, RefreshCw, CheckCircle, XCircle, AlertCircle,
  Clock, ArrowRightLeft, FolderOpen, Search, X, Eye, Activity,
} from 'lucide-react';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { appointmentStatusBadge } from '../../components/Badge';
import { appointmentsApi } from '../../api/appointments';
import { patientsApi } from '../../api/patients';
import { usersApi } from '../../api/users';
import { casesApi } from '../../api/cases';
import { useAppSelector } from '../../store/hooks';
import { formatDate } from '../../utils/formatters';
import type { Appointment, AppointmentType, AppointmentStatus, AppointmentSource, Patient, User } from '../../types';

// ─── Types ────────────────────────────────────────────────────────────────────

type StatusFilter = 'All' | AppointmentStatus;

interface NewApptForm {
  patient_id: string;
  doctor_id: string;
  case_id: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  type: AppointmentType;
  source: AppointmentSource;
  reason: string;
  notes: string;
}

interface CancelForm    { cancellation_reason: string; }
interface RescheduleForm { appointment_date: string; appointment_time: string; reschedule_reason: string; }
interface TransferForm  { transferred_to_doctor_id: string; transfer_reason: string; }

const APPT_TYPES: AppointmentType[]    = ['Consultation', 'Follow-up', 'Procedure', 'Lab Review', 'Other'];
const APPT_SOURCES: AppointmentSource[] = ['Receptionist', 'Patient', 'Doctor', 'Walk-in'];
const STATUS_TABS: StatusFilter[]      = ['All', 'Pending', 'Scheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled', 'No Show', 'Rescheduled'];
const LIMIT = 20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function sourceBadge(source: AppointmentSource | undefined) {
  if (!source) return null;
  const cfg: Record<AppointmentSource, { color: string; label: string }> = {
    Receptionist: { color: 'bg-blue-50 text-blue-700',   label: 'Receptionist' },
    Patient:      { color: 'bg-indigo-50 text-indigo-700', label: 'Patient' },
    Doctor:       { color: 'bg-teal-50 text-teal-700',   label: 'Doctor' },
    'Walk-in':    { color: 'bg-orange-50 text-orange-700', label: 'Walk-in' },
  };
  const c = cfg[source] ?? { color: 'bg-gray-100 text-gray-600', label: source };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${c.color}`}>
      {c.label}
    </span>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AppointmentsList() {
  const { user } = useAppSelector((s) => s.auth);
  const navigate = useNavigate();
  const canCreate = ['Receptionist', 'Doctor', 'LocationAdmin', 'SuperAdmin', 'Patient'].includes(user?.role ?? '');
  const canManage = ['Doctor', 'LocationAdmin', 'SuperAdmin'].includes(user?.role ?? '');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [page, setPage]                 = useState(1);
  const [totalPages, setTotalPages]     = useState(1);
  const [total, setTotal]               = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [dateFilter, setDateFilter]     = useState('');

  // Create modal
  const [showModal, setShowModal]     = useState(false);
  const [doctors, setDoctors]         = useState<User[]>([]);
  const [dropLoading, setDropLoading] = useState(false);
  const [submitting, setSubmitting]   = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Patient search
  const [patientSearch, setPatientSearch]           = useState('');
  const [patientSearchResults, setPatientSearchResults] = useState<Patient[]>([]);
  const [patientSearching, setPatientSearching]     = useState(false);
  const [selectedPatient, setSelectedPatient]       = useState<Patient | null>(null);

  // Patient cases
  const [patientCases, setPatientCases] = useState<Array<{ id: number; case_number: string; title: string }>>([]);
  const [casesLoading, setCasesLoading] = useState(false);

  // Action modals
  const [cancelAppt, setCancelAppt]       = useState<Appointment | null>(null);
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [transferAppt, setTransferAppt]   = useState<Appointment | null>(null);
  const [actionError, setActionError]     = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<Record<number, boolean>>({});

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<NewApptForm>({
    defaultValues: { duration_minutes: 30, type: 'Consultation', source: 'Receptionist' },
  });
  const cancelForm    = useForm<CancelForm>();
  const rescheduleForm = useForm<RescheduleForm>();
  const transferForm  = useForm<TransferForm>();

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchAppointments = useCallback(async (p: number = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await appointmentsApi.list({
        page: p,
        limit: LIMIT,
        status: statusFilter === 'All' ? undefined : statusFilter,
        date: dateFilter || undefined,
      });
      setAppointments(res.data);
      setPage(res.pagination.page);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err: any) {
      setError((err as Error)?.message ?? 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter]);

  useEffect(() => { fetchAppointments(1); }, [fetchAppointments]);

  // Load doctors when create modal opens
  useEffect(() => {
    if (!showModal) return;
    // Load doctors independently - don't block on patient loading
    usersApi.getUsersByRole('Doctor')
      .then((res) => setDoctors(res.data))
      .catch(() => {});
    setDropLoading(false);
  }, [showModal]);

  // Patient search debounce
  useEffect(() => {
    if (!patientSearch.trim() || patientSearch.length < 2) {
      setPatientSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setPatientSearching(true);
      try {
        const res = await patientsApi.list({ search: patientSearch.trim(), limit: 15 });
        setPatientSearchResults(res.data);
      } catch {
        setPatientSearchResults([]);
      } finally {
        setPatientSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [patientSearch]);

  // Load cases for the selected patient
  useEffect(() => {
    if (!selectedPatient) { setPatientCases([]); return; }
    setCasesLoading(true);
    casesApi.list({ patient_id: selectedPatient.id, limit: 20 })
      .then((res) => setPatientCases(res.data as any))
      .catch(() => setPatientCases([]))
      .finally(() => setCasesLoading(false));
  }, [selectedPatient]);

  // Load Patient's own cases when they open the modal (no selectedPatient needed)
  useEffect(() => {
    if (!showModal || user?.role !== 'Patient') return;
    setCasesLoading(true);
    casesApi.list({ limit: 20 })
      .then((res) => setPatientCases(res.data as any))
      .catch(() => setPatientCases([]))
      .finally(() => setCasesLoading(false));
  }, [showModal, user?.role]);

  // Load doctors for transfer modal
  useEffect(() => {
    if (!transferAppt) return;
    usersApi.getUsersByRole('Doctor').then((res) => setDoctors(res.data)).catch(() => {});
  }, [transferAppt]);

  // ── Create appointment ─────────────────────────────────────────────────────

  const onSubmit = async (data: NewApptForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await appointmentsApi.create({
        // Patient role: backend auto-resolves patient_id from the session; omit to avoid Zod .positive() failing on 0
        ...(user?.role !== 'Patient' && { patient_id: Number(data.patient_id) }),
        doctor_id:        Number(data.doctor_id),
        case_id:          data.case_id ? Number(data.case_id) : undefined,
        appointment_date: data.appointment_date,
        appointment_time: data.appointment_time,
        duration_minutes: Number(data.duration_minutes),
        type:             data.type,
        source:           data.source,
        reason:           data.reason.trim() || undefined,
        notes:            data.notes.trim()  || undefined,
      });
      setShowModal(false);
      reset();
      fetchAppointments(1);
    } catch (err: any) {
      setSubmitError((err as Error)?.message ?? 'Failed to schedule appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Status quick-actions ───────────────────────────────────────────────────

  const updateStatus = async (id: number, status: AppointmentStatus) => {
    setActionLoading((prev) => ({ ...prev, [id]: true }));
    try {
      await appointmentsApi.update(id, { status });
      fetchAppointments(page);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to update appointment.');
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  // ── Cancel ────────────────────────────────────────────────────────────────

  const onCancelSubmit = async (data: CancelForm) => {
    if (!cancelAppt) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await appointmentsApi.cancel(cancelAppt.id, data.cancellation_reason);
      setCancelAppt(null);
      cancelForm.reset();
      fetchAppointments(page);
    } catch (err: any) {
      setActionError(err?.response?.data?.message ?? 'Failed to cancel appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Reschedule ────────────────────────────────────────────────────────────

  const onRescheduleSubmit = async (data: RescheduleForm) => {
    if (!rescheduleAppt) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await appointmentsApi.reschedule(rescheduleAppt.id, {
        appointment_date:  data.appointment_date,
        appointment_time:  data.appointment_time,
        reschedule_reason: data.reschedule_reason || undefined,
      });
      setRescheduleAppt(null);
      rescheduleForm.reset();
      fetchAppointments(page);
    } catch (err: any) {
      setActionError(err?.response?.data?.message ?? 'Failed to reschedule appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Transfer ──────────────────────────────────────────────────────────────

  const onTransferSubmit = async (data: TransferForm) => {
    if (!transferAppt) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await appointmentsApi.transfer(transferAppt.id, {
        transferred_to_doctor_id: Number(data.transferred_to_doctor_id),
        transfer_reason:           data.transfer_reason || undefined,
      });
      setTransferAppt(null);
      transferForm.reset();
      fetchAppointments(page);
    } catch (err: any) {
      setActionError(err?.response?.data?.message ?? 'Failed to transfer appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenModal = () => {
    reset({ duration_minutes: 30, type: 'Consultation', source: user?.role === 'Patient' ? 'Patient' : 'Receptionist' });
    setSubmitError(null);
    setPatientSearch('');
    setPatientSearchResults([]);
    setSelectedPatient(null);
    setPatientCases([]);
    setShowModal(true);
  };

  const openCancel = (appt: Appointment) => {
    setActionError(null);
    cancelForm.reset();
    setCancelAppt(appt);
  };
  const openReschedule = (appt: Appointment) => {
    setActionError(null);
    rescheduleForm.reset({ appointment_date: appt.appointment_date, appointment_time: appt.appointment_time.slice(0, 5) });
    setRescheduleAppt(appt);
  };
  const openTransfer = (appt: Appointment) => {
    setActionError(null);
    transferForm.reset();
    setTransferAppt(appt);
  };

  // ── Action buttons per row ─────────────────────────────────────────────────

  function renderActions(appt: Appointment) {
    const busy = !!actionLoading[appt.id];
    const isActive = ['Pending', 'Scheduled', 'Confirmed'].includes(appt.status);
    const isDone   = ['Completed', 'Cancelled', 'No Show'].includes(appt.status);
    const isPatient = user?.role === 'Patient';

    const viewLabel = isPatient && appt.status === 'Completed' ? 'View Notes' : 'View';

    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {/* View button — always shown for all roles */}
        <button
          onClick={() => navigate(`/appointments/${appt.id}`)}
          className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <Eye className="h-3.5 w-3.5" />{viewLabel}
        </button>

        {canManage && (
          <>
            {appt.status === 'Scheduled' && (
              <button
                onClick={() => updateStatus(appt.id, 'Confirmed')}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100 disabled:opacity-50 transition-colors"
              >
                <CheckCircle className="h-3.5 w-3.5" />Confirm
              </button>
            )}
            {(appt.status === 'Confirmed') && (
              <button
                onClick={() => updateStatus(appt.id, 'In Progress')}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition-colors"
              >
                <Clock className="h-3.5 w-3.5" />Start
              </button>
            )}
            {(appt.status === 'Confirmed' || appt.status === 'In Progress') && (
              <button
                onClick={() => updateStatus(appt.id, 'Completed')}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100 disabled:opacity-50 transition-colors"
              >
                <CheckCircle className="h-3.5 w-3.5" />Complete
              </button>
            )}
            {(isActive || appt.status === 'In Progress') && (
              <>
                <button
                  onClick={() => openReschedule(appt)}
                  disabled={busy}
                  className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className="h-3.5 w-3.5" />Reschedule
                </button>
                <button
                  onClick={() => openTransfer(appt)}
                  disabled={busy}
                  className="flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 disabled:opacity-50 transition-colors"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />Transfer
                </button>
                {appt.status !== 'Pending' && (
                  <button
                    onClick={() => updateStatus(appt.id, 'No Show')}
                    disabled={busy}
                    className="flex items-center gap-1 rounded-lg bg-gray-100 px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-200 disabled:opacity-50 transition-colors"
                  >
                    <AlertCircle className="h-3.5 w-3.5" />No Show
                  </button>
                )}
                <button
                  onClick={() => openCancel(appt)}
                  disabled={busy}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50 transition-colors"
                >
                  <XCircle className="h-3.5 w-3.5" />Cancel
                </button>
              </>
            )}
            {busy && <RefreshCw className="h-3.5 w-3.5 animate-spin text-gray-400" />}
            {isDone && !busy && <span className="text-xs text-gray-400 italic">No actions</span>}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {loading ? 'Loading…' : `${total} appointment${total !== 1 ? 's' : ''}`}
          </p>
        </div>
        {canCreate && (
          <button
            onClick={handleOpenModal}
            className="flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Schedule Appointment
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-400" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          {dateFilter && (
            <button onClick={() => setDateFilter('')} className="text-xs text-gray-500 hover:text-gray-700 underline">
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200 overflow-x-auto">
        {STATUS_TABS.map((tab) => (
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
        <ErrorMessage message={error} onRetry={() => fetchAppointments(page)} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          {appointments.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
                <Calendar className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-sm font-semibold text-gray-600">No appointments found</p>
              <p className="max-w-xs text-xs text-gray-400">
                {dateFilter ? `No appointments on ${formatDate(dateFilter)}.` : 'Schedule your first appointment.'}
              </p>
              {canCreate && (
                <button
                  onClick={handleOpenModal}
                  className="mt-1 flex items-center gap-1.5 rounded-lg border border-dashed border-blue-300 px-4 py-2 text-xs font-medium text-blue-600 hover:border-blue-400 hover:bg-blue-50 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />Schedule appointment
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px]">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Date & Time</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Patient</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Doctor</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Type / Source</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Reason</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {appointments.map((appt) => (
                      <tr key={appt.id} className="transition-colors hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <p className="text-sm font-semibold text-gray-900">{formatDate(appt.appointment_date)}</p>
                          <p className="text-xs text-gray-500">{appt.appointment_time.slice(0, 5)} · {appt.duration_minutes} min</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-gray-900">{appt.patient_name ?? '—'}</p>
                          {appt.mrn && <p className="text-xs text-gray-400">{appt.mrn}</p>}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">{appt.doctor_name ?? '—'}</td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-700">{appt.type}</p>
                          <div className="mt-0.5">{sourceBadge(appt.source)}</div>
                          {appt.case_id && (
                            <Link
                              to={`/cases/${appt.case_id}`}
                              className="mt-0.5 flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800"
                            >
                              <FolderOpen className="h-3 w-3" />Case #{appt.case_id}
                            </Link>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            {appointmentStatusBadge(appt.status)}
                            {appt.has_vitals === 1 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-green-600">
                                <Activity className="h-3 w-3" />Vitals
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-[160px] truncate text-sm text-gray-600" title={appt.reason ?? ''}>
                            {appt.reason ?? <span className="text-gray-300">—</span>}
                          </p>
                          {appt.cancellation_reason && (
                            <p className="max-w-[160px] truncate text-xs text-red-500" title={appt.cancellation_reason}>
                              Cancelled: {appt.cancellation_reason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">{renderActions(appt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} totalPages={totalPages} onPageChange={(p) => fetchAppointments(p)} />
            </>
          )}
        </div>
      )}

      {/* ── Create Appointment Modal ───────────────────────────────────────────── */}
      <Modal isOpen={showModal} onClose={() => { if (!submitting) { setShowModal(false); reset(); }}} title="Schedule Appointment" size="lg">
        {dropLoading ? <PageLoader /> : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Patient <span className="text-red-500">*</span></label>
                {user?.role === 'Patient' ? (
                  /* Patient booking for themselves — no search needed */
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
                    Booking as <span className="font-semibold">{user.first_name} {user.last_name}</span>
                  </div>
                ) : selectedPatient ? (
                  <div className="flex items-center justify-between rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm">
                    <span className="font-medium text-green-800">{selectedPatient.first_name} {selectedPatient.last_name} — {selectedPatient.mrn}</span>
                    <button type="button" onClick={() => { setSelectedPatient(null); setValue('patient_id', ''); setPatientSearch(''); }} className="ml-2 text-green-600 hover:text-green-800">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <Search className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      placeholder="Search patient by name or MRN…"
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      className="input-field pl-9"
                      autoComplete="off"
                    />
                    {patientSearching && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-gray-400" />
                      </div>
                    )}
                    {patientSearchResults.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg">
                        {patientSearchResults.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-blue-50 first:rounded-t-lg last:rounded-b-lg"
                            onClick={() => { setSelectedPatient(p); setValue('patient_id', String(p.id), { shouldValidate: true }); setPatientSearch(''); setPatientSearchResults([]); }}
                          >
                            <span className="font-medium text-gray-900">{p.first_name} {p.last_name}</span>
                            <span className="ml-auto text-xs text-gray-500">{p.mrn}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {/* Hidden input to hold patient_id for react-hook-form (staff only) */}
                {user?.role !== 'Patient' && (
                  <input type="hidden" {...register('patient_id', { required: 'Patient is required' })} />
                )}
                {errors.patient_id && <p className="mt-1 text-xs text-red-600">{errors.patient_id.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Doctor <span className="text-red-500">*</span></label>
                <select {...register('doctor_id', { required: 'Doctor is required' })} className={errors.doctor_id ? 'input-field border-red-300' : 'input-field'}>
                  <option value="">Select doctor…</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>)}
                </select>
                {errors.doctor_id && <p className="mt-1 text-xs text-red-600">{errors.doctor_id.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Date <span className="text-red-500">*</span></label>
                <input type="date" min={todayISO()} {...register('appointment_date', { required: 'Date is required' })} className={errors.appointment_date ? 'input-field border-red-300' : 'input-field'} />
                {errors.appointment_date && <p className="mt-1 text-xs text-red-600">{errors.appointment_date.message}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Time <span className="text-red-500">*</span></label>
                <input type="time" {...register('appointment_time', { required: 'Time is required' })} className={errors.appointment_time ? 'input-field border-red-300' : 'input-field'} />
                {errors.appointment_time && <p className="mt-1 text-xs text-red-600">{errors.appointment_time.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Type</label>
                <select {...register('type')} className="input-field">
                  {APPT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Source</label>
                <select {...register('source')} className="input-field">
                  {APPT_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">Duration (min)</label>
                <input type="number" min={5} max={480} step={5} {...register('duration_minutes', { valueAsNumber: true })} className="input-field" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Link to Case <span className="text-xs font-normal text-gray-400">(optional)</span>
              </label>
              {user?.role !== 'Patient' && !selectedPatient ? (
                <p className="text-xs text-gray-400 italic">Select a patient first to link a case</p>
              ) : casesLoading ? (
                <p className="text-xs text-gray-400">Loading cases…</p>
              ) : (
                <select {...register('case_id')} className="input-field">
                  <option value="">No case</option>
                  {patientCases.map((c) => (
                    <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Reason</label>
              <textarea rows={2} placeholder="Brief reason…" {...register('reason')} className="input-field resize-none" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Notes</label>
              <textarea rows={2} placeholder="Additional notes…" {...register('notes')} className="input-field resize-none" />
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button type="button" onClick={() => setShowModal(false)} disabled={submitting} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
                {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><Plus className="h-4 w-4" />Schedule</>}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ── Cancel Modal ──────────────────────────────────────────────────────── */}
      <Modal isOpen={!!cancelAppt} onClose={() => { if (!submitting) { setCancelAppt(null); cancelForm.reset(); }}} title="Cancel Appointment">
        <form onSubmit={cancelForm.handleSubmit(onCancelSubmit)} className="space-y-4">
          {actionError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>}
          {cancelAppt && (
            <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
              <p><span className="font-medium">Patient:</span> {cancelAppt.patient_name}</p>
              <p><span className="font-medium">Date:</span> {formatDate(cancelAppt.appointment_date)} at {cancelAppt.appointment_time.slice(0, 5)}</p>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Cancellation Reason <span className="text-red-500">*</span></label>
            <textarea
              rows={3}
              placeholder="Provide a reason for cancellation…"
              {...cancelForm.register('cancellation_reason', { required: 'Reason is required', minLength: { value: 3, message: 'Minimum 3 characters' } })}
              className={cancelForm.formState.errors.cancellation_reason ? 'input-field border-red-300 resize-none' : 'input-field resize-none'}
            />
            {cancelForm.formState.errors.cancellation_reason && (
              <p className="mt-1 text-xs text-red-600">{cancelForm.formState.errors.cancellation_reason.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setCancelAppt(null)} disabled={submitting} className="btn-secondary">Back</button>
            <button type="submit" disabled={submitting} className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Cancelling…</> : <><XCircle className="h-4 w-4" />Cancel Appointment</>}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Reschedule Modal ──────────────────────────────────────────────────── */}
      <Modal isOpen={!!rescheduleAppt} onClose={() => { if (!submitting) { setRescheduleAppt(null); rescheduleForm.reset(); }}} title="Reschedule Appointment">
        <form onSubmit={rescheduleForm.handleSubmit(onRescheduleSubmit)} className="space-y-4">
          {actionError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>}
          {rescheduleAppt && (
            <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
              <p><span className="font-medium">Patient:</span> {rescheduleAppt.patient_name}</p>
              <p><span className="font-medium">Current:</span> {formatDate(rescheduleAppt.appointment_date)} at {rescheduleAppt.appointment_time.slice(0, 5)}</p>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">New Date <span className="text-red-500">*</span></label>
              <input type="date" min={todayISO()} {...rescheduleForm.register('appointment_date', { required: 'Date is required' })} className={rescheduleForm.formState.errors.appointment_date ? 'input-field border-red-300' : 'input-field'} />
              {rescheduleForm.formState.errors.appointment_date && <p className="mt-1 text-xs text-red-600">{rescheduleForm.formState.errors.appointment_date.message}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">New Time <span className="text-red-500">*</span></label>
              <input type="time" {...rescheduleForm.register('appointment_time', { required: 'Time is required' })} className={rescheduleForm.formState.errors.appointment_time ? 'input-field border-red-300' : 'input-field'} />
              {rescheduleForm.formState.errors.appointment_time && <p className="mt-1 text-xs text-red-600">{rescheduleForm.formState.errors.appointment_time.message}</p>}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Reason (optional)</label>
            <textarea rows={2} placeholder="Reason for rescheduling…" {...rescheduleForm.register('reschedule_reason')} className="input-field resize-none" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setRescheduleAppt(null)} disabled={submitting} className="btn-secondary">Back</button>
            <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><RefreshCw className="h-4 w-4" />Reschedule</>}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Transfer Modal ────────────────────────────────────────────────────── */}
      <Modal isOpen={!!transferAppt} onClose={() => { if (!submitting) { setTransferAppt(null); transferForm.reset(); }}} title="Transfer Appointment">
        <form onSubmit={transferForm.handleSubmit(onTransferSubmit)} className="space-y-4">
          {actionError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>}
          {transferAppt && (
            <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
              <p><span className="font-medium">Patient:</span> {transferAppt.patient_name}</p>
              <p><span className="font-medium">Current Doctor:</span> {transferAppt.doctor_name}</p>
              <p><span className="font-medium">Date:</span> {formatDate(transferAppt.appointment_date)} at {transferAppt.appointment_time.slice(0, 5)}</p>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Transfer to Doctor <span className="text-red-500">*</span></label>
            <select
              {...transferForm.register('transferred_to_doctor_id', { required: 'Doctor is required' })}
              className={transferForm.formState.errors.transferred_to_doctor_id ? 'input-field border-red-300' : 'input-field'}
            >
              <option value="">Select doctor…</option>
              {doctors
                .filter((d) => d.id !== transferAppt?.doctor_id)
                .map((d) => <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>)
              }
            </select>
            {transferForm.formState.errors.transferred_to_doctor_id && (
              <p className="mt-1 text-xs text-red-600">{transferForm.formState.errors.transferred_to_doctor_id.message}</p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Transfer Reason (optional)</label>
            <textarea rows={2} placeholder="Reason for transferring…" {...transferForm.register('transfer_reason')} className="input-field resize-none" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setTransferAppt(null)} disabled={submitting} className="btn-secondary">Back</button>
            <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Transferring…</> : <><ArrowRightLeft className="h-4 w-4" />Transfer</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
