import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  ArrowLeft, RefreshCw, Activity, FileText, Clock,
  CheckCircle2, Edit2, ChevronDown, ChevronUp, User,
  Pill, FlaskConical, Receipt, Printer, Plus,
} from 'lucide-react';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { appointmentsApi } from '../../api/appointments';
import { prescriptionsApi } from '../../api/prescriptions';
import { labApi } from '../../api/lab';
import { billingApi } from '../../api/billing';
import { medicationsApi } from '../../api/medications';
import { useAppSelector } from '../../store/hooks';
import { formatDate, formatCurrency } from '../../utils/formatters';
import type {
  Appointment, AppointmentVitals, AppointmentFindings,
  Prescription, LabOrder, AppointmentBill, Medication,
} from '../../types';

// ─── Status badges ─────────────────────────────────────────────────────────────

function statusBadge(status: string) {
  const cfg: Record<string, string> = {
    'Pending':     'bg-yellow-50 text-yellow-700 border border-yellow-200',
    'Scheduled':   'bg-blue-50 text-blue-700 border border-blue-200',
    'Confirmed':   'bg-indigo-50 text-indigo-700 border border-indigo-200',
    'In Progress': 'bg-purple-50 text-purple-700 border border-purple-200',
    'Completed':   'bg-green-50 text-green-700 border border-green-200',
    'Cancelled':   'bg-red-50 text-red-700 border border-red-200',
    'No Show':     'bg-gray-100 text-gray-600 border border-gray-200',
    'Rescheduled': 'bg-orange-50 text-orange-700 border border-orange-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg[status] ?? 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}

function rxStatusBadge(st: string) {
  const cfg: Record<string, string> = {
    'Pending':   'bg-yellow-50 text-yellow-700 border border-yellow-200',
    'Dispensed': 'bg-green-50 text-green-700 border border-green-200',
    'Cancelled': 'bg-red-50 text-red-700 border border-red-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg[st] ?? 'bg-gray-100 text-gray-600'}`}>
      {st}
    </span>
  );
}

function labStatusBadge(st: string) {
  const cfg: Record<string, string> = {
    'Pending':     'bg-yellow-50 text-yellow-700 border border-yellow-200',
    'In Progress': 'bg-blue-50 text-blue-700 border border-blue-200',
    'Completed':   'bg-green-50 text-green-700 border border-green-200',
    'Cancelled':   'bg-red-50 text-red-700 border border-red-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg[st] ?? 'bg-gray-100 text-gray-600'}`}>
      {st}
    </span>
  );
}

function billStatusBadge(st: string) {
  const cfg: Record<string, string> = {
    'Pending': 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    'Paid':    'bg-green-50 text-green-700 border border-green-200',
    'Waived':  'bg-gray-100 text-gray-600 border border-gray-200',
    'Partial': 'bg-blue-50 text-blue-700 border border-blue-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg[st] ?? 'bg-gray-100 text-gray-600'}`}>
      {st}
    </span>
  );
}

// ─── Vitals row helper ─────────────────────────────────────────────────────────

function VitalItem({ label, value, unit }: { label: string; value: number | null; unit?: string }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="flex flex-col">
      <span className="text-xs text-gray-400">{label}</span>
      <span className="font-semibold text-gray-800">
        {value}{unit ? <span className="ml-0.5 text-xs font-normal text-gray-500">{unit}</span> : null}
      </span>
    </div>
  );
}

// ─── Form types ────────────────────────────────────────────────────────────────

interface FindingsForm {
  chief_complaint: string;
  examination_notes: string;
  diagnosis: string;
  treatment_plan: string;
  follow_up_notes: string;
}

interface RxForm {
  medication_id: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  quantity: string;
  instructions: string;
}

interface LabOrderForm {
  test_name: string;
  category: string;
  priority: string;
  price: string;
  clinical_notes: string;
}

interface HistoryRow {
  id: number;
  appointment_date: string;
  appointment_time: string;
  type: string;
  status: string;
  reason: string | null;
  doctor_name: string;
  diagnosis: string | null;
  chief_complaint: string | null;
  treatment_plan: string | null;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AppointmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);

  const apptId          = Number(id);
  const isDoctor        = user?.role === 'Doctor' || user?.role === 'SuperAdmin';
  const canRecordVitals = ['Receptionist', 'Nurse', 'LocationAdmin', 'SuperAdmin'].includes(user?.role ?? '');

  // ── Core state ─────────────────────────────────────────────────────────────
  const [appt,     setAppt]     = useState<Appointment | null>(null);
  const [vitals,   setVitals]   = useState<AppointmentVitals | null>(null);
  const [findings, setFindings] = useState<AppointmentFindings | null>(null);
  const [history,  setHistory]  = useState<HistoryRow[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);

  // Outpatient data
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [labOrders,     setLabOrders]     = useState<LabOrder[]>([]);
  const [bills,         setBills]         = useState<AppointmentBill[]>([]);
  const [medications,   setMedications]   = useState<Medication[]>([]);

  // Findings editing
  const [editingFindings,    setEditingFindings]    = useState(false);
  const [findingsSubmitting, setFindingsSubmitting] = useState(false);
  const [findingsError,      setFindingsError]      = useState<string | null>(null);

  // Vitals modal
  const [showVitalsModal, setShowVitalsModal]   = useState(false);
  const [vitalsSubmitting, setVitalsSubmitting] = useState(false);
  const [vitalsError,      setVitalsError]      = useState<string | null>(null);

  // Prescription form
  const [showRxForm,   setShowRxForm]   = useState(false);
  const [rxSubmitting, setRxSubmitting] = useState(false);
  const [rxError,      setRxError]      = useState<string | null>(null);

  // Lab order form
  const [showLabForm,   setShowLabForm]   = useState(false);
  const [labSubmitting, setLabSubmitting] = useState(false);
  const [labError,      setLabError]      = useState<string | null>(null);

  // History expand
  const [historyExpanded, setHistoryExpanded] = useState(false);

  const findingsForm = useForm<FindingsForm>();
  const vitalsForm   = useForm<Record<string, string>>();
  const rxForm       = useForm<RxForm>({ defaultValues: { route: 'Oral', quantity: '1' } });
  const labForm      = useForm<LabOrderForm>({ defaultValues: { priority: 'Routine' } });

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [apptRes, vitalsRes, findingsRes, historyRes, rxRes, labRes, billsRes] = await Promise.allSettled([
        appointmentsApi.getById(apptId),
        appointmentsApi.getVitals(apptId),
        appointmentsApi.getFindings(apptId),
        appointmentsApi.getHistory(apptId),
        prescriptionsApi.getByAppointment(apptId),
        labApi.getByAppointment(apptId),
        billingApi.listAppointmentBillsByAppt(apptId),
      ]);
      if (apptRes.status === 'rejected') throw new Error(apptRes.reason?.response?.data?.message ?? 'Failed to load appointment');
      setAppt(apptRes.value.data);
      setVitals(vitalsRes.status === 'fulfilled' ? vitalsRes.value.data : null);
      setFindings(findingsRes.status === 'fulfilled' ? findingsRes.value.data : null);
      setHistory(historyRes.status === 'fulfilled' ? (historyRes.value.data ?? []) : []);
      setPrescriptions(rxRes.status === 'fulfilled' ? (rxRes.value.data ?? []) : []);
      setLabOrders(labRes.status === 'fulfilled' ? (labRes.value.data ?? []) : []);
      setBills(billsRes.status === 'fulfilled' ? (billsRes.value.data ?? []) : []);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load appointment.');
    } finally {
      setLoading(false);
    }
  }, [apptId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Load medications for doctor prescription form
  useEffect(() => {
    if (isDoctor) {
      medicationsApi.list({ limit: 200 })
        .then((r) => setMedications(r.data ?? []))
        .catch(() => {});
    }
  }, [isDoctor]);

  // ── Findings handlers ──────────────────────────────────────────────────────

  const onSubmitFindings = async (data: FindingsForm) => {
    setFindingsSubmitting(true);
    setFindingsError(null);
    const payload = {
      chief_complaint:   data.chief_complaint?.trim()   || undefined,
      examination_notes: data.examination_notes?.trim() || undefined,
      diagnosis:         data.diagnosis?.trim()         || undefined,
      treatment_plan:    data.treatment_plan?.trim()    || undefined,
      follow_up_notes:   data.follow_up_notes?.trim()   || undefined,
    };
    try {
      if (findings) {
        await appointmentsApi.updateFindings(apptId, payload);
      } else {
        await appointmentsApi.addFindings(apptId, payload);
      }
      setEditingFindings(false);
      fetchAll();
    } catch (err: any) {
      setFindingsError(err?.response?.data?.message ?? 'Failed to save findings.');
    } finally {
      setFindingsSubmitting(false);
    }
  };

  const openEditFindings = () => {
    findingsForm.reset({
      chief_complaint:   findings?.chief_complaint   ?? '',
      examination_notes: findings?.examination_notes ?? '',
      diagnosis:         findings?.diagnosis         ?? '',
      treatment_plan:    findings?.treatment_plan    ?? '',
      follow_up_notes:   findings?.follow_up_notes   ?? '',
    });
    setFindingsError(null);
    setEditingFindings(true);
  };

  // ── Vitals handlers ────────────────────────────────────────────────────────

  const onSubmitVitals = async (data: Record<string, string>) => {
    setVitalsSubmitting(true);
    setVitalsError(null);
    const payload: Record<string, number | string> = {};
    const numFields = ['temperature','pulse','respiration_rate','systolic_bp','diastolic_bp','spo2','weight','height','pain_score'];
    numFields.forEach((f) => { if (data[f]) payload[f] = Number(data[f]); });
    if (data.notes) payload.notes = data.notes;
    try {
      await appointmentsApi.recordVitals(apptId, payload as any);
      setShowVitalsModal(false);
      vitalsForm.reset();
      fetchAll();
    } catch (err: any) {
      setVitalsError(err?.response?.data?.message ?? 'Failed to save vitals.');
    } finally {
      setVitalsSubmitting(false);
    }
  };

  const openVitalsModal = () => {
    vitalsForm.reset({
      temperature:      vitals?.temperature      != null ? String(vitals.temperature)      : '',
      pulse:            vitals?.pulse            != null ? String(vitals.pulse)            : '',
      respiration_rate: vitals?.respiration_rate != null ? String(vitals.respiration_rate) : '',
      systolic_bp:      vitals?.systolic_bp      != null ? String(vitals.systolic_bp)      : '',
      diastolic_bp:     vitals?.diastolic_bp     != null ? String(vitals.diastolic_bp)     : '',
      spo2:             vitals?.spo2             != null ? String(vitals.spo2)             : '',
      weight:           vitals?.weight           != null ? String(vitals.weight)           : '',
      height:           vitals?.height           != null ? String(vitals.height)           : '',
      pain_score:       vitals?.pain_score       != null ? String(vitals.pain_score)       : '',
      notes:            vitals?.notes            ?? '',
    });
    setVitalsError(null);
    setShowVitalsModal(true);
  };

  // ── Prescription submit ────────────────────────────────────────────────────

  const onRxSubmit = async (data: RxForm) => {
    setRxSubmitting(true);
    setRxError(null);
    try {
      await prescriptionsApi.create({
        appointment_id: apptId,
        medication_id:  Number(data.medication_id),
        dosage:         data.dosage.trim(),
        frequency:      data.frequency.trim(),
        duration:       data.duration.trim(),
        route:          data.route as any,
        quantity:       data.quantity ? Number(data.quantity) : 1,
        instructions:   data.instructions?.trim() || undefined,
      });
      setShowRxForm(false);
      rxForm.reset({ route: 'Oral', quantity: '1' });
      fetchAll();
    } catch (err: any) {
      setRxError(err?.response?.data?.message ?? err?.message ?? 'Failed to create prescription.');
    } finally {
      setRxSubmitting(false);
    }
  };

  // ── Lab order submit ───────────────────────────────────────────────────────

  const onLabSubmit = async (data: LabOrderForm) => {
    setLabSubmitting(true);
    setLabError(null);
    try {
      await labApi.create({
        appointment_id: apptId,
        test_name:      data.test_name.trim(),
        category:       data.category?.trim()       || undefined,
        priority:       data.priority as any,
        price:          data.price ? Number(data.price) : 0,
        clinical_notes: data.clinical_notes?.trim() || undefined,
      });
      setShowLabForm(false);
      labForm.reset({ priority: 'Routine' });
      fetchAll();
    } catch (err: any) {
      setLabError(err?.response?.data?.message ?? err?.message ?? 'Failed to create lab order.');
    } finally {
      setLabSubmitting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) return <PageLoader />;
  if (error)   return <ErrorMessage message={error} onRetry={fetchAll} />;
  if (!appt)   return null;

  const canAddFindings   = isDoctor && ['In Progress', 'Completed'].includes(appt.status);
  const displayedHistory = historyExpanded ? history : history.slice(0, 3);
  const totalBilled      = bills.reduce((s, b) => s + Number(b.total_amount), 0);
  const totalPaid        = bills.reduce((s, b) => s + Number(b.amount_paid), 0);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate('/appointments')}
            className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900">
                {appt.type} — {appt.patient_name ?? 'Patient'}
              </h1>
              {statusBadge(appt.status)}
            </div>
            <p className="mt-0.5 text-sm text-gray-500">
              {appt.mrn && <span className="font-mono text-gray-400 mr-2">MRN: {appt.mrn}</span>}
              <span>Dr. {appt.doctor_name ?? '—'}</span>
              <span className="mx-1.5">·</span>
              <span>{formatDate(appt.appointment_date)}</span>
              <span className="mx-1.5">·</span>
              <span>{appt.appointment_time?.slice(0, 5)}</span>
              <span className="mx-1.5">·</span>
              <span>{appt.duration_minutes} min</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {bills.length > 0 && (
            <button
              onClick={() => window.open(`/billing/receipt/${apptId}`, '_blank')}
              className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
          )}
          {canRecordVitals && (
            <button
              onClick={openVitalsModal}
              className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Activity className="h-4 w-4" />
              {vitals ? 'Update Vitals' : 'Record Vitals'}
            </button>
          )}
        </div>
      </div>

      {/* ── Vitals Panel ── */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-500" /> Vitals
          </h2>
          {vitals && (
            <span className="text-xs text-gray-400">
              Recorded by {vitals.recorded_by_name ?? '—'} · {formatDate(vitals.recorded_at)}
            </span>
          )}
        </div>

        {vitals ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <VitalItem label="Temperature"   value={vitals.temperature}      unit="°C" />
            <VitalItem label="Pulse"         value={vitals.pulse}            unit="bpm" />
            <VitalItem label="Resp. Rate"    value={vitals.respiration_rate} unit="/min" />
            <VitalItem label="Systolic BP"   value={vitals.systolic_bp}      unit="mmHg" />
            <VitalItem label="Diastolic BP"  value={vitals.diastolic_bp}     unit="mmHg" />
            <VitalItem label="SpO₂"          value={vitals.spo2}             unit="%" />
            <VitalItem label="Weight"        value={vitals.weight}           unit="kg" />
            <VitalItem label="Height"        value={vitals.height}           unit="cm" />
            <VitalItem label="Pain Score"    value={vitals.pain_score}       unit="/10" />
            {vitals.notes && (
              <div className="col-span-2 sm:col-span-3 lg:col-span-5">
                <span className="text-xs text-gray-400">Notes</span>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{vitals.notes}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 py-8 text-center">
            <Activity className="h-8 w-8 text-gray-200" />
            <p className="text-sm text-gray-400">No vitals recorded yet.</p>
            {canRecordVitals && (
              <button onClick={openVitalsModal} className="mt-1 text-xs font-medium text-blue-600 hover:underline">
                Record now
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Two-column: History + Findings ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

        {/* Patient History */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-gray-700 flex items-center gap-2">
            <Clock className="h-4 w-4 text-gray-400" /> Previous Appointments
          </h2>
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1 py-8">
              <User className="h-8 w-8 text-gray-200" />
              <p className="text-sm text-gray-400">No previous completed appointments.</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-gray-100">
                {displayedHistory.map((h) => (
                  <div key={h.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          {formatDate(h.appointment_date)} · {h.appointment_time?.slice(0, 5)}
                        </p>
                        <p className="text-xs text-gray-500">Dr. {h.doctor_name} · {h.type}</p>
                        {h.diagnosis && (
                          <p className="mt-1 text-xs text-gray-700">
                            <span className="font-medium">Dx: </span>{h.diagnosis}
                          </p>
                        )}
                        {!h.diagnosis && h.chief_complaint && (
                          <p className="mt-1 text-xs text-gray-500 italic">{h.chief_complaint}</p>
                        )}
                      </div>
                      <span className="flex-shrink-0 rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-700">
                        {h.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {history.length > 3 && (
                <button
                  onClick={() => setHistoryExpanded((e) => !e)}
                  className="mt-2 flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                >
                  {historyExpanded
                    ? <><ChevronUp className="h-3 w-3" />Show less</>
                    : <><ChevronDown className="h-3 w-3" />Show {history.length - 3} more</>}
                </button>
              )}
            </>
          )}
        </div>

        {/* Findings Panel */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-500" /> Clinical Findings
            </h2>
            {findings && isDoctor && (
              <button
                onClick={openEditFindings}
                className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700"
              >
                <Edit2 className="h-3.5 w-3.5" />Edit
              </button>
            )}
          </div>

          {editingFindings ? (
            <form onSubmit={findingsForm.handleSubmit(onSubmitFindings)} className="space-y-3">
              {findingsError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{findingsError}</div>}
              {[
                { key: 'chief_complaint',   label: 'Chief Complaint' },
                { key: 'examination_notes', label: 'Examination Notes' },
                { key: 'diagnosis',         label: 'Diagnosis' },
                { key: 'treatment_plan',    label: 'Treatment Plan' },
                { key: 'follow_up_notes',   label: 'Follow-up Notes' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
                  <textarea
                    rows={2}
                    {...findingsForm.register(key as keyof FindingsForm)}
                    className="input-field resize-none text-sm"
                    placeholder={`${label}…`}
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setEditingFindings(false)} disabled={findingsSubmitting} className="btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={findingsSubmitting} className="btn-primary flex items-center gap-1.5 text-xs">
                  {findingsSubmitting ? <><RefreshCw className="h-3 w-3 animate-spin" />Saving…</> : <><CheckCircle2 className="h-3 w-3" />Save Findings</>}
                </button>
              </div>
            </form>
          ) : findings ? (
            <dl className="space-y-3 text-sm">
              {findings.chief_complaint && (
                <div><dt className="text-xs text-gray-400">Chief Complaint</dt><dd className="text-gray-800 whitespace-pre-wrap">{findings.chief_complaint}</dd></div>
              )}
              {findings.examination_notes && (
                <div><dt className="text-xs text-gray-400">Examination Notes</dt><dd className="text-gray-700 whitespace-pre-wrap">{findings.examination_notes}</dd></div>
              )}
              {findings.diagnosis && (
                <div><dt className="text-xs text-gray-400">Diagnosis</dt><dd className="font-medium text-gray-900 whitespace-pre-wrap">{findings.diagnosis}</dd></div>
              )}
              {findings.treatment_plan && (
                <div><dt className="text-xs text-gray-400">Treatment Plan</dt><dd className="text-gray-700 whitespace-pre-wrap">{findings.treatment_plan}</dd></div>
              )}
              {findings.follow_up_notes && (
                <div><dt className="text-xs text-gray-400">Follow-up Notes</dt><dd className="text-gray-700 whitespace-pre-wrap">{findings.follow_up_notes}</dd></div>
              )}
              <p className="text-xs text-gray-400 pt-1">
                Recorded by {findings.doctor_name ?? '—'} · {formatDate(findings.created_at)}
              </p>
            </dl>
          ) : canAddFindings ? (
            <div>
              <p className="mb-3 text-sm text-gray-400">No findings recorded yet. Add clinical findings below.</p>
              <button onClick={() => { findingsForm.reset(); setFindingsError(null); setEditingFindings(true); }} className="btn-primary flex items-center gap-1.5 text-sm">
                <FileText className="h-4 w-4" />Add Findings
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 py-8">
              <FileText className="h-8 w-8 text-gray-200" />
              <p className="text-sm text-gray-400">Findings not yet recorded.</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Doctor: Prescribe Medication ── */}
      {canAddFindings && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Pill className="h-4 w-4 text-purple-500" /> Prescribe Medication
            </h2>
            <button
              onClick={() => { setShowRxForm((v) => !v); setRxError(null); }}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              {showRxForm ? <><ChevronUp className="h-3.5 w-3.5" />Hide</> : <><Plus className="h-3.5 w-3.5" />Add</>}
            </button>
          </div>

          {showRxForm && (
            <form onSubmit={rxForm.handleSubmit(onRxSubmit)} className="mt-4 space-y-3">
              {rxError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{rxError}</div>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-600">Medication *</label>
                  <select {...rxForm.register('medication_id', { required: true })} className="input-field text-sm">
                    <option value="">Select medication…</option>
                    {medications.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.generic_name}{m.brand_name ? ` (${m.brand_name})` : ''} — {m.strength} {m.dosage_form}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Dosage *</label>
                  <input type="text" placeholder="e.g. 500mg" {...rxForm.register('dosage', { required: true })} className="input-field text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Frequency *</label>
                  <input type="text" placeholder="e.g. Twice daily" {...rxForm.register('frequency', { required: true })} className="input-field text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Duration *</label>
                  <input type="text" placeholder="e.g. 7 days" {...rxForm.register('duration', { required: true })} className="input-field text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Route *</label>
                  <select {...rxForm.register('route', { required: true })} className="input-field text-sm">
                    {['Oral','IV','IM','SC','Topical','Inhalation','Other'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Quantity</label>
                  <input type="number" min="1" {...rxForm.register('quantity')} className="input-field text-sm" placeholder="1" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-600">Instructions (optional)</label>
                  <textarea rows={2} {...rxForm.register('instructions')} className="input-field resize-none text-sm" placeholder="Special instructions…" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowRxForm(false)} disabled={rxSubmitting} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={rxSubmitting} className="btn-primary flex items-center gap-1.5 text-xs">
                  {rxSubmitting ? <><RefreshCw className="h-3 w-3 animate-spin" />Saving…</> : <><Pill className="h-3 w-3" />Prescribe</>}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ── Doctor: Order Lab Test ── */}
      {canAddFindings && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-blue-500" /> Order Lab Test
            </h2>
            <button
              onClick={() => { setShowLabForm((v) => !v); setLabError(null); }}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              {showLabForm ? <><ChevronUp className="h-3.5 w-3.5" />Hide</> : <><Plus className="h-3.5 w-3.5" />Add</>}
            </button>
          </div>

          {showLabForm && (
            <form onSubmit={labForm.handleSubmit(onLabSubmit)} className="mt-4 space-y-3">
              {labError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{labError}</div>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Test Name *</label>
                  <input type="text" placeholder="e.g. Full Blood Count" {...labForm.register('test_name', { required: true })} className="input-field text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Category</label>
                  <input type="text" placeholder="e.g. Haematology" {...labForm.register('category')} className="input-field text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Priority</label>
                  <select {...labForm.register('priority')} className="input-field text-sm">
                    <option value="Routine">Routine</option>
                    <option value="Urgent">Urgent</option>
                    <option value="STAT">STAT</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Price (₦)</label>
                  <input type="number" min="0" step="0.01" placeholder="0.00" {...labForm.register('price')} className="input-field text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-600">Clinical Notes (optional)</label>
                  <textarea rows={2} {...labForm.register('clinical_notes')} className="input-field resize-none text-sm" placeholder="Relevant clinical information…" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowLabForm(false)} disabled={labSubmitting} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={labSubmitting} className="btn-primary flex items-center gap-1.5 text-xs">
                  {labSubmitting ? <><RefreshCw className="h-3 w-3 animate-spin" />Saving…</> : <><FlaskConical className="h-3 w-3" />Order Test</>}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ── Prescriptions panel ── */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-gray-700 flex items-center gap-2">
          <Pill className="h-4 w-4 text-purple-500" /> Prescriptions
          {prescriptions.length > 0 && (
            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">{prescriptions.length}</span>
          )}
        </h2>
        {prescriptions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1 py-8">
            <Pill className="h-8 w-8 text-gray-200" />
            <p className="text-sm text-gray-400">No prescriptions yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left">
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Medication</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Dosage</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Frequency</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Duration</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Qty</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Status</th>
                  <th className="pb-2 text-xs font-medium text-gray-500">Dispensed by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {prescriptions.map((rx) => (
                  <tr key={rx.id}>
                    <td className="py-2 pr-4 font-medium text-gray-800">
                      {rx.medication_name ?? '—'}
                      {rx.strength && <span className="ml-1 text-xs text-gray-500">{rx.strength}</span>}
                    </td>
                    <td className="py-2 pr-4 text-gray-700">{rx.dosage}</td>
                    <td className="py-2 pr-4 text-gray-700">{rx.frequency}</td>
                    <td className="py-2 pr-4 text-gray-700">{rx.duration}</td>
                    <td className="py-2 pr-4 text-gray-700">{rx.quantity ?? 1}</td>
                    <td className="py-2 pr-4">{rxStatusBadge(rx.status)}</td>
                    <td className="py-2 text-xs text-gray-500">{rx.dispensed_by_name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Lab Orders panel ── */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-blue-500" /> Lab Orders
            {labOrders.length > 0 && (
              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">{labOrders.length}</span>
            )}
          </h2>
          {labOrders.some((o) => o.status === 'Completed') && (
            <button
              onClick={() => window.open(`/lab/results/${apptId}`, '_blank')}
              className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Lab Report
            </button>
          )}
        </div>
        {labOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1 py-8">
            <FlaskConical className="h-8 w-8 text-gray-200" />
            <p className="text-sm text-gray-400">No lab orders yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left">
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Test</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Priority</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Status</th>
                  <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Result</th>
                  <th className="pb-2 text-xs font-medium text-gray-500">Interpretation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {labOrders.map((lo) => (
                  <tr key={lo.id}>
                    <td className="py-2 pr-4 font-medium text-gray-800">
                      {lo.test_name}
                      {lo.category && <span className="ml-1 text-xs text-gray-400">({lo.category})</span>}
                    </td>
                    <td className="py-2 pr-4 text-xs text-gray-600">{lo.priority}</td>
                    <td className="py-2 pr-4">{labStatusBadge(lo.status)}</td>
                    <td className="py-2 pr-4 text-gray-700">
                      {lo.result_value
                        ? <span>{lo.result_value}{lo.unit ? ` ${lo.unit}` : ''}</span>
                        : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="py-2">
                      {lo.interpretation
                        ? <span className={`text-xs font-medium ${
                            lo.interpretation === 'Normal'   ? 'text-green-700'  :
                            lo.interpretation === 'Low'      ? 'text-blue-700'   :
                            lo.interpretation === 'High'     ? 'text-orange-700' :
                            lo.interpretation === 'Critical' ? 'text-red-700'    : 'text-gray-700'
                          }`}>{lo.interpretation}</span>
                        : <span className="text-gray-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Billing panel ── */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
            <Receipt className="h-4 w-4 text-green-500" /> Billing
            {bills.length > 0 && (
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                {bills.length} item{bills.length !== 1 ? 's' : ''}
              </span>
            )}
          </h2>
          {bills.length > 0 && (
            <button
              onClick={() => window.open(`/billing/receipt/${apptId}`, '_blank')}
              className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700"
            >
              <Printer className="h-3.5 w-3.5" />Print Receipt
            </button>
          )}
        </div>

        {bills.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1 py-8">
            <Receipt className="h-8 w-8 text-gray-200" />
            <p className="text-sm text-gray-400">No bills generated yet.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-left">
                    <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Bill #</th>
                    <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Description</th>
                    <th className="pb-2 pr-4 text-xs font-medium text-gray-500">Type</th>
                    <th className="pb-2 pr-4 text-right text-xs font-medium text-gray-500">Amount</th>
                    <th className="pb-2 text-xs font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {bills.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2 pr-4 font-mono text-xs text-gray-500">{b.bill_number}</td>
                      <td className="py-2 pr-4 text-gray-800">{b.description}</td>
                      <td className="py-2 pr-4 text-xs text-gray-500">{b.bill_type}</td>
                      <td className="py-2 pr-4 text-right font-medium text-gray-800">{formatCurrency(b.total_amount)}</td>
                      <td className="py-2">{billStatusBadge(b.payment_status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-col items-end gap-1 border-t border-gray-100 pt-3">
              <div className="flex gap-6 text-sm">
                <span className="text-gray-500">Total Billed:</span>
                <span className="font-semibold text-gray-900">{formatCurrency(totalBilled)}</span>
              </div>
              <div className="flex gap-6 text-sm">
                <span className="text-gray-500">Amount Paid:</span>
                <span className="font-medium text-green-700">{formatCurrency(totalPaid)}</span>
              </div>
              {totalBilled - totalPaid > 0 && (
                <div className="flex gap-6 text-sm">
                  <span className="text-gray-500">Balance:</span>
                  <span className="font-semibold text-red-600">{formatCurrency(totalBilled - totalPaid)}</span>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Record Vitals Modal ── */}
      <Modal isOpen={showVitalsModal} onClose={() => { if (!vitalsSubmitting) { setShowVitalsModal(false); vitalsForm.reset(); }}} title={vitals ? 'Update Vitals' : 'Record Vitals'}>
        <form onSubmit={vitalsForm.handleSubmit(onSubmitVitals)} className="space-y-4">
          {vitalsError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{vitalsError}</div>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { key: 'temperature',      label: 'Temperature (°C)',    step: '0.1', min: '30',  max: '45' },
              { key: 'pulse',            label: 'Pulse (bpm)',          step: '1',   min: '20',  max: '300' },
              { key: 'respiration_rate', label: 'Resp. Rate (/min)',    step: '1',   min: '5',   max: '60' },
              { key: 'systolic_bp',      label: 'Systolic BP (mmHg)',   step: '1',   min: '50',  max: '300' },
              { key: 'diastolic_bp',     label: 'Diastolic BP (mmHg)', step: '1',   min: '30',  max: '200' },
              { key: 'spo2',             label: 'SpO₂ (%)',             step: '1',   min: '50',  max: '100' },
              { key: 'weight',           label: 'Weight (kg)',           step: '0.1', min: '1',   max: '500' },
              { key: 'height',           label: 'Height (cm)',           step: '0.1', min: '30',  max: '250' },
              { key: 'pain_score',       label: 'Pain Score (0–10)',    step: '1',   min: '0',   max: '10' },
            ].map(({ key, label, step, min, max }) => (
              <div key={key}>
                <label className="mb-1 block text-xs font-medium text-gray-600">{label}</label>
                <input
                  type="number"
                  step={step}
                  min={min}
                  max={max}
                  {...vitalsForm.register(key)}
                  className="input-field text-sm"
                  placeholder="—"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">Notes (optional)</label>
            <textarea rows={2} {...vitalsForm.register('notes')} className="input-field resize-none" placeholder="Any additional observations…" />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => setShowVitalsModal(false)} disabled={vitalsSubmitting} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={vitalsSubmitting} className="btn-primary flex items-center gap-2">
              {vitalsSubmitting ? <><RefreshCw className="h-4 w-4 animate-spin" />Saving…</> : <><Activity className="h-4 w-4" />Save Vitals</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
