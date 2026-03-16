import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  FolderOpen, ArrowLeft, RefreshCw, Plus, MessageSquare,
  AlertTriangle, Clock, CheckCircle2, UserPlus, ChevronDown,
  Calendar, Lock, XCircle, CheckCircle,
} from 'lucide-react';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { casesApi } from '../../api/cases';
import { usersApi } from '../../api/users';
import { useAppSelector } from '../../store/hooks';
import { formatDate } from '../../utils/formatters';
import type {
  Case, CaseNote, CaseConsultation, CaseStatus, CasePriority,
  CaseNoteType, Appointment, User,
} from '../../types';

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
    Routine:  { cls: 'bg-gray-100 text-gray-600',   icon: <Clock className="h-3 w-3" /> },
    Urgent:   { cls: 'bg-amber-100 text-amber-700', icon: <AlertTriangle className="h-3 w-3" /> },
    Critical: { cls: 'bg-red-100 text-red-700',     icon: <AlertTriangle className="h-3 w-3" /> },
  };
  const c = cfg[priority];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${c.cls}`}>
      {c.icon}{priority}
    </span>
  );
}

function noteTypeDot(type: CaseNoteType) {
  const cfg: Record<CaseNoteType, string> = {
    'Progress Note':    'bg-blue-500',
    'Test Result':      'bg-purple-500',
    'Consultation':     'bg-teal-500',
    'Treatment Update': 'bg-green-500',
    'Status Change':    'bg-orange-500',
    'General':          'bg-gray-400',
  };
  return cfg[type] ?? 'bg-gray-400';
}

function consultationStatusBadge(status: CaseConsultation['status']) {
  const cfg: Record<string, string> = {
    Pending:   'bg-amber-100 text-amber-700',
    Accepted:  'bg-blue-100 text-blue-700',
    Completed: 'bg-green-100 text-green-700',
    Declined:  'bg-red-100 text-red-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cfg[status] ?? 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}

// ─── Form types ────────────────────────────────────────────────────────────────

interface AddNoteForm {
  note_type: CaseNoteType;
  content: string;
  is_private: boolean;
}

interface ConsultForm {
  consultant_id: string;
  request_notes: string;
}

interface RespondForm {
  response_notes: string;
  status: 'Accepted' | 'Completed' | 'Declined';
}

interface UpdateCaseForm {
  status: CaseStatus;
  priority: CasePriority;
  final_diagnosis: string;
  resolution_notes: string;
}

const NOTE_TYPES: CaseNoteType[] = [
  'Progress Note', 'Test Result', 'Consultation', 'Treatment Update', 'Status Change', 'General',
];

const CASE_STATUSES: CaseStatus[] = [
  'Active', 'Under Investigation', 'Awaiting Test Results', 'Pending Review', 'Resolved', 'Referred', 'Closed',
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function CaseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);

  const caseId = Number(id);
  const isDoctor = user?.role === 'Doctor';
  const canManage = ['Doctor', 'LocationAdmin', 'SuperAdmin'].includes(user?.role ?? '');

  // ── Data ────────────────────────────────────────────────────────────────────
  const [caseData, setCaseData]           = useState<Case | null>(null);
  const [notes, setNotes]                 = useState<CaseNote[]>([]);
  const [consultations, setConsultations] = useState<CaseConsultation[]>([]);
  const [linkedAppts, setLinkedAppts]     = useState<Appointment[]>([]);
  const [doctors, setDoctors]             = useState<User[]>([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState<string | null>(null);

  // ── Modals ──────────────────────────────────────────────────────────────────
  const [showAddNote, setShowAddNote]         = useState(false);
  const [showConsult, setShowConsult]         = useState(false);
  const [showUpdate, setShowUpdate]           = useState(false);
  const [respondTarget, setRespondTarget]     = useState<CaseConsultation | null>(null);
  const [submitting, setSubmitting]           = useState(false);
  const [submitError, setSubmitError]         = useState<string | null>(null);
  const [closingCase, setClosingCase]         = useState(false);

  const noteForm    = useForm<AddNoteForm>({ defaultValues: { note_type: 'Progress Note', is_private: false } });
  const consultForm = useForm<ConsultForm>();
  const respondForm = useForm<RespondForm>({ defaultValues: { status: 'Completed' } });
  const updateForm  = useForm<UpdateCaseForm>();

  // ── Fetch ───────────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [caseRes, notesRes, consultRes, apptsRes] = await Promise.all([
        casesApi.getById(caseId),
        casesApi.listNotes(caseId),
        casesApi.listConsultations(caseId),
        casesApi.getAppointments(caseId),
      ]);
      setCaseData(caseRes.data);
      setNotes(notesRes.data);
      setConsultations(consultRes.data);
      setLinkedAppts(apptsRes.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load case.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Load doctors when consult modal opens
  useEffect(() => {
    if (!showConsult) return;
    usersApi.list({ role: 'Doctor', limit: 100 })
      .then((res) => setDoctors(res.data))
      .catch(() => {});
  }, [showConsult]);

  // ── Add Note ────────────────────────────────────────────────────────────────

  const onAddNote = async (data: AddNoteForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await casesApi.addNote(caseId, {
        note_type:  data.note_type,
        content:    data.content.trim(),
        is_private: data.is_private,
      });
      setShowAddNote(false);
      noteForm.reset({ note_type: 'Progress Note', is_private: false });
      fetchAll();
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message ?? 'Failed to add note.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Request Consultation ────────────────────────────────────────────────────

  const onConsult = async (data: ConsultForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await casesApi.requestConsultation(caseId, {
        consultant_id: Number(data.consultant_id),
        request_notes: data.request_notes.trim(),
      });
      setShowConsult(false);
      consultForm.reset();
      fetchAll();
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message ?? 'Failed to request consultation.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Respond to Consultation ─────────────────────────────────────────────────

  const onRespond = async (data: RespondForm) => {
    if (!respondTarget) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await casesApi.respondConsultation(caseId, respondTarget.id, {
        response_notes: data.response_notes.trim(),
        status:         data.status,
      });
      setRespondTarget(null);
      respondForm.reset({ status: 'Completed' });
      fetchAll();
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message ?? 'Failed to respond to consultation.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Update Case ─────────────────────────────────────────────────────────────

  const onUpdateCase = async (data: UpdateCaseForm) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await casesApi.update(caseId, {
        status:           data.status,
        priority:         data.priority,
        final_diagnosis:  data.final_diagnosis.trim() || undefined,
        resolution_notes: data.resolution_notes.trim() || undefined,
      });
      setShowUpdate(false);
      fetchAll();
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message ?? 'Failed to update case.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Close Case ──────────────────────────────────────────────────────────────

  const handleCloseCase = async () => {
    if (!window.confirm('Close this case? This action marks it as fully closed.')) return;
    setClosingCase(true);
    try {
      await casesApi.close(caseId);
      fetchAll();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to close case.');
    } finally {
      setClosingCase(false);
    }
  };

  const openUpdateModal = () => {
    if (!caseData) return;
    updateForm.reset({
      status:           caseData.status,
      priority:         caseData.priority,
      final_diagnosis:  caseData.final_diagnosis ?? '',
      resolution_notes: caseData.resolution_notes ?? '',
    });
    setSubmitError(null);
    setShowUpdate(true);
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  if (loading) return <PageLoader />;
  if (error)   return <ErrorMessage message={error} onRetry={fetchAll} />;
  if (!caseData) return null;

  const isClosed   = caseData.status === 'Closed';
  const isResolved = caseData.status === 'Resolved' || isClosed;

  // Is the current user the consultant on any pending consultation?
  const myPendingConsultation = consultations.find(
    (c) => c.consultant_id === user?.id && c.status === 'Pending',
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate('/cases')}
            className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900">{caseData.title}</h1>
              {statusBadge(caseData.status)}
              {priorityBadge(caseData.priority)}
            </div>
            <p className="mt-0.5 flex items-center gap-2 text-sm text-gray-500">
              <span className="font-mono text-gray-400">{caseData.case_number}</span>
              <span>·</span>
              <span>Patient: <span className="font-medium text-gray-700">{caseData.patient_name ?? '—'}</span></span>
              <span>·</span>
              <span>Dr. {caseData.doctor_name ?? '—'}</span>
            </p>
          </div>
        </div>

        {/* Quick actions */}
        {canManage && !isClosed && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => { setSubmitError(null); noteForm.reset({ note_type: 'Progress Note', is_private: false }); setShowAddNote(true); }}
              className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Plus className="h-4 w-4" />Add Note
            </button>
            {isDoctor && (
              <button
                onClick={() => { setSubmitError(null); consultForm.reset(); setShowConsult(true); }}
                className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <UserPlus className="h-4 w-4" />Request Consult
              </button>
            )}
            <button
              onClick={openUpdateModal}
              className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <ChevronDown className="h-4 w-4" />Update Case
            </button>
            {!isResolved && (
              <button
                onClick={() => casesApi.update(caseId, { status: 'Resolved' }).then(fetchAll).catch((e) => alert(e?.response?.data?.message ?? 'Failed'))}
                className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 transition-colors"
              >
                <CheckCircle2 className="h-4 w-4" />Mark Resolved
              </button>
            )}
            {!isClosed && (
              <button
                onClick={handleCloseCase}
                disabled={closingCase}
                className="flex items-center gap-1.5 rounded-lg bg-gray-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                {closingCase ? <RefreshCw className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                Close Case
              </button>
            )}
          </div>
        )}
      </div>

      {/* Respond-to-consultation banner */}
      {myPendingConsultation && (
        <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50 px-5 py-3">
          <div>
            <p className="text-sm font-semibold text-teal-800">You have a pending consultation request on this case</p>
            <p className="text-xs text-teal-600 mt-0.5">{myPendingConsultation.request_notes}</p>
          </div>
          <button
            onClick={() => { setSubmitError(null); respondForm.reset({ status: 'Completed' }); setRespondTarget(myPendingConsultation); }}
            className="flex-shrink-0 flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors"
          >
            <MessageSquare className="h-4 w-4" />Respond
          </button>
        </div>
      )}

      {/* Two-panel layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* LEFT: Timeline */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Case Timeline</h2>
          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-16 text-center shadow-sm">
              <MessageSquare className="h-8 w-8 text-gray-300" />
              <p className="text-sm text-gray-500">No notes yet. Add the first note to start documenting this case.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Vertical line */}
              <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-200" />
              <div className="space-y-4">
                {notes.map((note) => (
                  <div key={note.id} className="relative flex gap-4">
                    {/* Dot */}
                    <div className={`relative z-10 mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${noteTypeDot(note.note_type)} text-white shadow-sm`}>
                      <MessageSquare className="h-3.5 w-3.5" />
                    </div>
                    {/* Note card */}
                    <div className="flex-1 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-gray-700 bg-gray-100 rounded-full px-2 py-0.5">{note.note_type}</span>
                          {note.is_private && (
                            <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                              <Lock className="h-3 w-3" />Private
                            </span>
                          )}
                        </div>
                        <p className="flex-shrink-0 text-xs text-gray-400">{formatDate(note.created_at)}</p>
                      </div>
                      <p className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">{note.content}</p>
                      <p className="mt-2 text-xs text-gray-400">by {note.author_name ?? 'Unknown'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Info panel */}
        <div className="space-y-4">
          {/* Case Info */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">Case Details</h3>
            <dl className="space-y-2.5 text-sm">
              <div>
                <dt className="text-xs text-gray-400">Type</dt>
                <dd className="font-medium text-gray-800">{caseData.case_type}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400">Opened</dt>
                <dd className="font-medium text-gray-800">{formatDate(caseData.created_at)}</dd>
              </div>
              {caseData.resolved_at && (
                <div>
                  <dt className="text-xs text-gray-400">Resolved</dt>
                  <dd className="font-medium text-green-700">{formatDate(caseData.resolved_at)}</dd>
                </div>
              )}
              {caseData.closed_at && (
                <div>
                  <dt className="text-xs text-gray-400">Closed</dt>
                  <dd className="font-medium text-gray-600">{formatDate(caseData.closed_at)}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Symptoms / Assessment */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">Clinical Information</h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-gray-400 mb-1">Initial Symptoms</p>
                <p className="text-gray-700 whitespace-pre-wrap">{caseData.initial_symptoms}</p>
              </div>
              {caseData.preliminary_assessment && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Preliminary Assessment</p>
                  <p className="text-gray-700 whitespace-pre-wrap">{caseData.preliminary_assessment}</p>
                </div>
              )}
              {caseData.investigation_plan && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Investigation Plan</p>
                  <p className="text-gray-700 whitespace-pre-wrap">{caseData.investigation_plan}</p>
                </div>
              )}
              {caseData.final_diagnosis && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Final Diagnosis</p>
                  <p className="font-medium text-gray-800 whitespace-pre-wrap">{caseData.final_diagnosis}</p>
                </div>
              )}
              {caseData.resolution_notes && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Resolution Notes</p>
                  <p className="text-gray-700 whitespace-pre-wrap">{caseData.resolution_notes}</p>
                </div>
              )}
            </div>
          </div>

          {/* Consultations */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">Consultations ({consultations.length})</h3>
            {consultations.length === 0 ? (
              <p className="text-xs text-gray-400">No consultations requested.</p>
            ) : (
              <div className="space-y-3">
                {consultations.map((c) => (
                  <div key={c.id} className="rounded-lg border border-gray-100 bg-gray-50 p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-gray-800">Dr. {c.consultant_name ?? '—'}</p>
                      {consultationStatusBadge(c.status)}
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{c.request_notes}</p>
                    {c.response_notes && (
                      <p className="mt-2 text-xs text-gray-700 border-t border-gray-200 pt-2">
                        <span className="font-medium">Response: </span>{c.response_notes}
                      </p>
                    )}
                    {c.consultant_id === user?.id && c.status === 'Pending' && (
                      <button
                        onClick={() => { setSubmitError(null); respondForm.reset({ status: 'Completed' }); setRespondTarget(c); }}
                        className="mt-2 text-xs font-medium text-teal-600 hover:text-teal-800 underline"
                      >
                        Respond
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Linked Appointments */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-gray-700">Linked Appointments ({linkedAppts.length})</h3>
            {linkedAppts.length === 0 ? (
              <p className="text-xs text-gray-400">No appointments linked to this case.</p>
            ) : (
              <div className="space-y-2">
                {linkedAppts.map((appt) => (
                  <Link
                    key={appt.id}
                    to="/appointments"
                    className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50 p-2.5 text-xs hover:bg-gray-100 transition-colors"
                  >
                    <Calendar className="h-4 w-4 flex-shrink-0 text-gray-400" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-800 truncate">{appt.patient_name ?? '—'}</p>
                      <p className="text-gray-500">{formatDate(appt.appointment_date)} · {appt.appointment_time?.slice(0, 5)} · {appt.type}</p>
                    </div>
                    <span className={`flex-shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                      appt.status === 'Completed' ? 'bg-green-100 text-green-700' :
                      appt.status === 'Cancelled' ? 'bg-red-100 text-red-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {appt.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Add Note Modal ────────────────────────────────────────────────────── */}
      <Modal isOpen={showAddNote} onClose={() => { if (!submitting) { setShowAddNote(false); noteForm.reset(); }}} title="Add Case Note">
        <form onSubmit={noteForm.handleSubmit(onAddNote)} className="space-y-4">
          {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Note Type</label>
            <select {...noteForm.register('note_type')} className="input-field">
              {NOTE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Content <span className="text-red-500">*</span></label>
            <textarea
              rows={5}
              placeholder="Document your clinical note…"
              {...noteForm.register('content', { required: 'Content is required', minLength: { value: 3, message: 'Minimum 3 characters' } })}
              className={noteForm.formState.errors.content ? 'input-field border-red-300 resize-none' : 'input-field resize-none'}
            />
            {noteForm.formState.errors.content && <p className="mt-1 text-xs text-red-600">{noteForm.formState.errors.content.message}</p>}
          </div>
          {isDoctor && (
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" {...noteForm.register('is_private')} className="rounded border-gray-300" />
              <Lock className="h-3.5 w-3.5 text-gray-400" />
              Private note (only visible to doctors)
            </label>
          )}
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setShowAddNote(false)} disabled={submitting} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><MessageSquare className="h-4 w-4" />Add Note</>}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Request Consultation Modal ────────────────────────────────────────── */}
      <Modal isOpen={showConsult} onClose={() => { if (!submitting) { setShowConsult(false); consultForm.reset(); }}} title="Request Consultation">
        <form onSubmit={consultForm.handleSubmit(onConsult)} className="space-y-4">
          {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Consulting Doctor <span className="text-red-500">*</span></label>
            <select
              {...consultForm.register('consultant_id', { required: 'Doctor is required' })}
              className={consultForm.formState.errors.consultant_id ? 'input-field border-red-300' : 'input-field'}
            >
              <option value="">Select doctor…</option>
              {doctors
                .filter((d) => d.id !== caseData.primary_doctor_id)
                .map((d) => <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>)
              }
            </select>
            {consultForm.formState.errors.consultant_id && <p className="mt-1 text-xs text-red-600">{consultForm.formState.errors.consultant_id.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Request Notes <span className="text-red-500">*</span></label>
            <textarea
              rows={4}
              placeholder="Describe what you need the consulting doctor to evaluate…"
              {...consultForm.register('request_notes', { required: 'Request notes are required', minLength: { value: 5, message: 'Minimum 5 characters' } })}
              className={consultForm.formState.errors.request_notes ? 'input-field border-red-300 resize-none' : 'input-field resize-none'}
            />
            {consultForm.formState.errors.request_notes && <p className="mt-1 text-xs text-red-600">{consultForm.formState.errors.request_notes.message}</p>}
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setShowConsult(false)} disabled={submitting} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Sending…</> : <><UserPlus className="h-4 w-4" />Request</>}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Respond to Consultation Modal ─────────────────────────────────────── */}
      <Modal isOpen={!!respondTarget} onClose={() => { if (!submitting) { setRespondTarget(null); respondForm.reset(); }}} title="Respond to Consultation">
        <form onSubmit={respondForm.handleSubmit(onRespond)} className="space-y-4">
          {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>}
          {respondTarget && (
            <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
              <p><span className="font-medium">Request from:</span> Dr. {respondTarget.requested_by_name ?? '—'}</p>
              <p className="mt-1">{respondTarget.request_notes}</p>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Response <span className="text-red-500">*</span></label>
            <textarea
              rows={4}
              placeholder="Provide your clinical opinion and recommendations…"
              {...respondForm.register('response_notes', { required: 'Response is required', minLength: { value: 5, message: 'Minimum 5 characters' } })}
              className={respondForm.formState.errors.response_notes ? 'input-field border-red-300 resize-none' : 'input-field resize-none'}
            />
            {respondForm.formState.errors.response_notes && <p className="mt-1 text-xs text-red-600">{respondForm.formState.errors.response_notes.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Status</label>
            <select {...respondForm.register('status')} className="input-field">
              <option value="Accepted">Accepted — I will follow up</option>
              <option value="Completed">Completed — Response provided</option>
              <option value="Declined">Declined — Unable to consult</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setRespondTarget(null)} disabled={submitting} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><CheckCircle className="h-4 w-4" />Submit Response</>}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Update Case Modal ─────────────────────────────────────────────────── */}
      <Modal isOpen={showUpdate} onClose={() => { if (!submitting) setShowUpdate(false); }} title="Update Case" size="lg">
        <form onSubmit={updateForm.handleSubmit(onUpdateCase)} className="space-y-4">
          {submitError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{submitError}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Status</label>
              <select {...updateForm.register('status')} className="input-field">
                {CASE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Priority</label>
              <select {...updateForm.register('priority')} className="input-field">
                <option value="Routine">Routine</option>
                <option value="Urgent">Urgent</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Final Diagnosis (optional)</label>
            <textarea rows={2} placeholder="Confirmed final diagnosis…" {...updateForm.register('final_diagnosis')} className="input-field resize-none" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Resolution Notes (optional)</label>
            <textarea rows={2} placeholder="Outcome summary, follow-up instructions…" {...updateForm.register('resolution_notes')} className="input-field resize-none" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setShowUpdate(false)} disabled={submitting} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex items-center gap-2">
              {submitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><FolderOpen className="h-4 w-4" />Save Changes</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
