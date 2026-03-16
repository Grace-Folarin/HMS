import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Activity, Stethoscope, FileText, ClipboardList, Receipt } from 'lucide-react';
import { admissionsApi } from '../../api/admissions';
import { vitalsApi } from '../../api/vitals';
import { diagnosesApi } from '../../api/diagnoses';
import { prescriptionsApi } from '../../api/prescriptions';
import { nursingApi } from '../../api/nursing';
import { billingApi } from '../../api/billing';
import { medicationsApi } from '../../api/medications';
import { useAppSelector } from '../../store/hooks';
import type {
  Admission, VitalSigns, Diagnosis, Prescription, NursingNote, BillingInvoice, Medication
} from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Badge, triageBadge, admissionStatusBadge, prescriptionStatusBadge, paymentStatusBadge } from '../../components/Badge';
import { formatDate, formatDateTime, formatCurrency } from '../../utils/formatters';

type Tab = 'vitals' | 'diagnoses' | 'prescriptions' | 'nursing' | 'billing';

export default function AdmissionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);
  const [admission, setAdmission] = useState<Admission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('vitals');

  // Tab data
  const [vitals, setVitals] = useState<VitalSigns[]>([]);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [nursingNotes, setNursingNotes] = useState<NursingNote[]>([]);
  const [invoice, setInvoice] = useState<BillingInvoice | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);

  // Modals
  const [showTriageModal, setShowTriageModal] = useState(false);
  const [showDischargeModal, setShowDischargeModal] = useState(false);
  const [showVitalModal, setShowVitalModal] = useState(false);
  const [showDiagnosisModal, setShowDiagnosisModal] = useState(false);
  const [showRxModal, setShowRxModal] = useState(false);
  const [showNursingModal, setShowNursingModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const triageForm = useForm<{ triage_level: string; ward: string; bed_number: string; attending_doctor_id: string }>();
  const dischargeForm = useForm<{ discharge_summary: string }>();
  const vitalForm = useForm<{ temperature: string; pulse: string; respiration_rate: string; systolic_bp: string; diastolic_bp: string; spo2: string; weight: string; height: string; pain_score: string; notes: string }>();
  const diagnosisForm = useForm<{ description: string; diagnosis_type: string; icd10_code: string; consultation_notes: string; treatment_plan: string }>();
  const rxForm = useForm<{ medication_id: string; dosage: string; frequency: string; duration: string; route: string; instructions: string; special_notes: string }>();
  const nursingForm = useForm<{ note_type: string; note: string }>();
  const invoiceForm = useForm<{ total_amount: string; discount: string; tax: string; notes: string }>();
  const paymentForm    = useForm<{ amount_paid: string; payment_method: string; insurance_claim_id: string }>();
  const watchPayMethod = paymentForm.watch('payment_method');

  const loadAdmission = useCallback(async () => {
    try {
      setLoading(true);
      const res = await admissionsApi.getById(Number(id));
      setAdmission(res.data);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load admission');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadTabData = useCallback(async () => {
    const admId = Number(id);
    try {
      if (tab === 'vitals') {
        const res = await vitalsApi.getByAdmission(admId);
        setVitals(res.data);
      } else if (tab === 'diagnoses') {
        const res = await diagnosesApi.getByAdmission(admId);
        setDiagnoses(res.data);
      } else if (tab === 'prescriptions') {
        const [rxRes, medRes] = await Promise.all([
          prescriptionsApi.getByAdmission(admId),
          medicationsApi.list({ limit: 100 }),
        ]);
        setPrescriptions(rxRes.data);
        setMedications(medRes.data);
      } else if (tab === 'nursing') {
        const res = await nursingApi.getByAdmission(admId);
        setNursingNotes(res.data);
      } else if (tab === 'billing') {
        try {
          const res = await billingApi.getByAdmission(admId);
          setInvoice(res.data);
        } catch { setInvoice(null); }
      }
    } catch { /* ignore tab load errors silently */ }
  }, [id, tab]);

  useEffect(() => { loadAdmission(); }, [loadAdmission]);
  useEffect(() => { if (admission) loadTabData(); }, [tab, admission, loadTabData]);

  // ─── Triage ───────────────────────────────────────────────────────────────
  const onTriage = async (d: { triage_level: string; ward: string; bed_number: string; attending_doctor_id: string }) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await admissionsApi.triage(admission.id, {
        triage_level: d.triage_level,
        ward: d.ward || undefined,
        bed_number: d.bed_number || undefined,
        attending_doctor_id: d.attending_doctor_id ? Number(d.attending_doctor_id) : undefined,
      });
      setShowTriageModal(false); loadAdmission();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Discharge ────────────────────────────────────────────────────────────
  const onDischarge = async (d: { discharge_summary: string }) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await admissionsApi.discharge(admission.id, { discharge_summary: d.discharge_summary });
      setShowDischargeModal(false); loadAdmission();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Vitals ───────────────────────────────────────────────────────────────
  const onVitals = async (d: Record<string, string>) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await vitalsApi.create(admission.id, {
        temperature: d.temperature ? Number(d.temperature) : null,
        pulse: d.pulse ? Number(d.pulse) : null,
        respiration_rate: d.respiration_rate ? Number(d.respiration_rate) : null,
        systolic_bp: d.systolic_bp ? Number(d.systolic_bp) : null,
        diastolic_bp: d.diastolic_bp ? Number(d.diastolic_bp) : null,
        spo2: d.spo2 ? Number(d.spo2) : null,
        weight: d.weight ? Number(d.weight) : null,
        height: d.height ? Number(d.height) : null,
        pain_score: d.pain_score ? Number(d.pain_score) : null,
        notes: d.notes || null,
      });
      setShowVitalModal(false); vitalForm.reset(); loadTabData();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Diagnosis ────────────────────────────────────────────────────────────
  const onDiagnosis = async (d: { description: string; diagnosis_type: string; icd10_code: string; consultation_notes: string; treatment_plan: string }) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await diagnosesApi.create({
        admission_id: admission.id,
        description: d.description,
        diagnosis_type: d.diagnosis_type as Diagnosis['diagnosis_type'],
        icd10_code: d.icd10_code || undefined,
        consultation_notes: d.consultation_notes || undefined,
        treatment_plan: d.treatment_plan || undefined,
      });
      setShowDiagnosisModal(false); diagnosisForm.reset(); loadTabData();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Prescription ─────────────────────────────────────────────────────────
  const onRx = async (d: { medication_id: string; dosage: string; frequency: string; duration: string; route: string; instructions: string; special_notes: string }) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await prescriptionsApi.create({
        admission_id: admission.id,
        medication_id: Number(d.medication_id),
        dosage: d.dosage,
        frequency: d.frequency,
        duration: d.duration,
        route: d.route as Prescription['route'],
        instructions: d.instructions || undefined,
        special_notes: d.special_notes || undefined,
      });
      setShowRxModal(false); rxForm.reset(); loadTabData();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Nursing note ─────────────────────────────────────────────────────────
  const onNursing = async (d: { note_type: string; note: string }) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await nursingApi.create({
        admission_id: admission.id,
        note_type: d.note_type as NursingNote['note_type'],
        note: d.note,
      });
      setShowNursingModal(false); nursingForm.reset(); loadTabData();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Invoice ──────────────────────────────────────────────────────────────
  const onInvoice = async (d: { total_amount: string; discount: string; tax: string; notes: string }) => {
    if (!admission) return;
    try { setSaving(true); setFormError('');
      await billingApi.create({
        admission_id: admission.id,
        total_amount: Number(d.total_amount),
        discount: d.discount ? Number(d.discount) : undefined,
        tax: d.tax ? Number(d.tax) : undefined,
        notes: d.notes || undefined,
      });
      setShowInvoiceModal(false); invoiceForm.reset(); loadTabData();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Payment ──────────────────────────────────────────────────────────────
  const onPayment = async (d: { amount_paid: string; payment_method: string; insurance_claim_id: string }) => {
    if (!invoice) return;
    try { setSaving(true); setFormError('');
      await billingApi.recordPayment(invoice.id, {
        amount_paid: Number(d.amount_paid),
        payment_method: d.payment_method,
        insurance_claim_id: d.insurance_claim_id || undefined,
      });
      setShowPaymentModal(false); paymentForm.reset(); loadTabData();
    } catch (e: unknown) { setFormError((e as Error).message); }
    finally { setSaving(false); }
  };

  // ─── Confirm diagnosis ────────────────────────────────────────────────────
  const confirmDiagnosis = async (diagId: number) => {
    try { await diagnosesApi.confirm(diagId); loadTabData(); }
    catch { /* ignore */ }
  };

  // ─── Dispense / Cancel Rx ─────────────────────────────────────────────────
  const dispenseRx = async (rxId: number) => {
    try { await prescriptionsApi.dispense(rxId); loadTabData(); }
    catch { /* ignore */ }
  };
  const cancelRx = async (rxId: number) => {
    try { await prescriptionsApi.cancel(rxId); loadTabData(); }
    catch { /* ignore */ }
  };

  if (loading) return <PageLoader />;
  if (error) return <ErrorMessage message={error} />;
  if (!admission) return null;

  const isActive = admission.status === 'Active';

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'vitals', label: 'Vitals', icon: <Activity className="h-4 w-4" /> },
    { key: 'diagnoses', label: 'Diagnoses', icon: <Stethoscope className="h-4 w-4" /> },
    { key: 'prescriptions', label: 'Prescriptions', icon: <FileText className="h-4 w-4" /> },
    { key: 'nursing', label: 'Nursing Notes', icon: <ClipboardList className="h-4 w-4" /> },
    { key: 'billing', label: 'Billing', icon: <Receipt className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="rounded-lg p-2 hover:bg-gray-100">
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">
                {admission.patient_name ?? `Patient #${admission.patient_id}`}
              </h1>
              {admissionStatusBadge(admission.status)}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Admitted {formatDateTime(admission.admitted_at)}
              {admission.attending_doctor_name && ` · Dr. ${admission.attending_doctor_name}`}
            </p>
          </div>
        </div>
        {isActive && (
          <div className="flex gap-2">
            <button
              onClick={() => { setShowTriageModal(true); setFormError(''); }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Set Triage
            </button>
            <button
              onClick={() => { setShowDischargeModal(true); setFormError(''); }}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
            >
              Discharge
            </button>
          </div>
        )}
      </div>

      {/* Admission info bar */}
      <div className="flex flex-wrap gap-4 rounded-xl border border-gray-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-medium text-gray-500">Chief Complaint</p>
          <p className="mt-0.5 text-sm text-gray-900">{admission.chief_complaint}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-500">Triage Level</p>
          <div className="mt-0.5">{triageBadge(admission.triage_level)}</div>
        </div>
        {admission.ward && (
          <div>
            <p className="text-xs font-medium text-gray-500">Ward / Bed</p>
            <p className="mt-0.5 text-sm text-gray-900">{admission.ward}{admission.bed_number ? ` / ${admission.bed_number}` : ''}</p>
          </div>
        )}
        {admission.discharged_at && (
          <div>
            <p className="text-xs font-medium text-gray-500">Discharged</p>
            <p className="mt-0.5 text-sm text-gray-900">{formatDateTime(admission.discharged_at)}</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="flex border-b border-gray-200">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-2 transition ${
                tab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* ─── VITALS TAB ─── */}
          {tab === 'vitals' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Vital Signs</h3>
                {isActive && (user?.role === 'Nurse' || user?.role === 'Doctor' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                  <button
                    onClick={() => { setShowVitalModal(true); setFormError(''); vitalForm.reset(); }}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Record Vitals
                  </button>
                )}
              </div>
              {vitals.length === 0 ? (
                <p className="text-sm text-gray-500">No vitals recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        {['Recorded', 'Temp (°C)', 'Pulse', 'RR', 'BP', 'SpO2 (%)', 'Weight (kg)', 'Height (cm)', 'Pain', 'By'].map((h) => (
                          <th key={h} className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {vitals.map((v) => (
                        <tr key={v.id}>
                          <td className="whitespace-nowrap px-4 py-2 text-gray-600">{formatDateTime(v.recorded_at)}</td>
                          <td className="px-4 py-2">{v.temperature ?? '—'}</td>
                          <td className="px-4 py-2">{v.pulse ?? '—'}</td>
                          <td className="px-4 py-2">{v.respiration_rate ?? '—'}</td>
                          <td className="px-4 py-2">{v.systolic_bp && v.diastolic_bp ? `${v.systolic_bp}/${v.diastolic_bp}` : '—'}</td>
                          <td className="px-4 py-2">{v.spo2 ?? '—'}</td>
                          <td className="px-4 py-2">{v.weight ?? '—'}</td>
                          <td className="px-4 py-2">{v.height ?? '—'}</td>
                          <td className="px-4 py-2">{v.pain_score ?? '—'}</td>
                          <td className="px-4 py-2 text-gray-500">{v.recorded_by_name ?? `#${v.recorded_by}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─── DIAGNOSES TAB ─── */}
          {tab === 'diagnoses' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Diagnoses</h3>
                {isActive && (user?.role === 'Doctor' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                  <button
                    onClick={() => { setShowDiagnosisModal(true); setFormError(''); diagnosisForm.reset(); }}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Add Diagnosis
                  </button>
                )}
              </div>
              {diagnoses.length === 0 ? (
                <p className="text-sm text-gray-500">No diagnoses recorded.</p>
              ) : (
                <div className="space-y-3">
                  {diagnoses.map((d) => (
                    <div key={d.id} className="rounded-lg border border-gray-200 p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900">{d.description}</p>
                            <Badge variant={d.diagnosis_type === 'Primary' ? 'info' : 'default'}>{d.diagnosis_type}</Badge>
                            <Badge variant={d.status === 'Confirmed' ? 'success' : d.status === 'Ruled Out' ? 'danger' : 'warning'}>
                              {d.status}
                            </Badge>
                          </div>
                          {d.icd10_code && <p className="mt-0.5 text-xs font-mono text-gray-500">ICD-10: {d.icd10_code}</p>}
                          {d.consultation_notes && <p className="mt-2 text-sm text-gray-600"><strong>Notes:</strong> {d.consultation_notes}</p>}
                          {d.treatment_plan && <p className="mt-1 text-sm text-gray-600"><strong>Plan:</strong> {d.treatment_plan}</p>}
                          <p className="mt-2 text-xs text-gray-400">By {d.doctor_name ?? `Dr #${d.doctor_id}`} · {formatDateTime(d.created_at)}</p>
                        </div>
                        {d.status === 'Provisional' && isActive && (
                          <button
                            onClick={() => confirmDiagnosis(d.id)}
                            className="ml-4 shrink-0 rounded-lg border border-green-300 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50"
                          >
                            Confirm
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── PRESCRIPTIONS TAB ─── */}
          {tab === 'prescriptions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Prescriptions</h3>
                {isActive && (user?.role === 'Doctor' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                  <button
                    onClick={() => { setShowRxModal(true); setFormError(''); rxForm.reset(); }}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Add Prescription
                  </button>
                )}
              </div>
              {prescriptions.length === 0 ? (
                <p className="text-sm text-gray-500">No prescriptions recorded.</p>
              ) : (
                <div className="space-y-3">
                  {prescriptions.map((rx) => (
                    <div key={rx.id} className="rounded-lg border border-gray-200 p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900">{rx.medication_name ?? `Medication #${rx.medication_id}`}</p>
                            {prescriptionStatusBadge(rx.status)}
                          </div>
                          <p className="mt-1 text-sm text-gray-600">
                            {rx.dosage} · {rx.frequency} · {rx.duration} · Route: {rx.route}
                          </p>
                          {rx.instructions && <p className="mt-1 text-sm text-gray-500">Instructions: {rx.instructions}</p>}
                          <p className="mt-2 text-xs text-gray-400">By {rx.doctor_name ?? `Dr #${rx.doctor_id}`} · {formatDateTime(rx.created_at)}</p>
                        </div>
                        {rx.status === 'Pending' && (
                          <div className="ml-4 flex shrink-0 gap-2">
                            {(user?.role === 'Pharmacist' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                              <button
                                onClick={() => dispenseRx(rx.id)}
                                className="rounded-lg border border-green-300 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50"
                              >
                                Dispense
                              </button>
                            )}
                            <button
                              onClick={() => cancelRx(rx.id)}
                              className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── NURSING TAB ─── */}
          {tab === 'nursing' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Nursing Notes</h3>
                {isActive && (user?.role === 'Nurse' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                  <button
                    onClick={() => { setShowNursingModal(true); setFormError(''); nursingForm.reset(); }}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Add Note
                  </button>
                )}
              </div>
              {nursingNotes.length === 0 ? (
                <p className="text-sm text-gray-500">No nursing notes recorded.</p>
              ) : (
                <div className="space-y-3">
                  {nursingNotes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-gray-200 p-4">
                      <div className="mb-2 flex items-center gap-2">
                        <Badge variant="info">{n.note_type}</Badge>
                        <span className="text-xs text-gray-400">
                          by {n.nurse_name ?? `Nurse #${n.nurse_id}`} · {formatDateTime(n.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 whitespace-pre-line">{n.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ─── BILLING TAB ─── */}
          {tab === 'billing' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Billing</h3>
                <div className="flex gap-2">
                  {!invoice && (user?.role === 'Receptionist' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                    <button
                      onClick={() => { setShowInvoiceModal(true); setFormError(''); invoiceForm.reset(); }}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Create Invoice
                    </button>
                  )}
                  {invoice && invoice.payment_status !== 'Paid' && (user?.role === 'Receptionist' || user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin') && (
                    <button
                      onClick={() => { setShowPaymentModal(true); setFormError(''); paymentForm.reset(); }}
                      className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700"
                    >
                      Record Payment
                    </button>
                  )}
                </div>
              </div>
              {!invoice ? (
                <p className="text-sm text-gray-500">No invoice created yet.</p>
              ) : (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <p className="font-mono text-sm font-medium text-gray-500">{invoice.invoice_number}</p>
                      <p className="text-xs text-gray-400">{formatDate(invoice.created_at)}</p>
                    </div>
                    {paymentStatusBadge(invoice.payment_status)}
                  </div>
                  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <dt className="text-xs font-medium text-gray-500">Total Amount</dt>
                      <dd className="mt-0.5 font-semibold text-gray-900">{formatCurrency(invoice.total_amount)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-gray-500">Discount</dt>
                      <dd className="mt-0.5 text-gray-900">{formatCurrency(invoice.discount)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-gray-500">Tax</dt>
                      <dd className="mt-0.5 text-gray-900">{formatCurrency(invoice.tax)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-gray-500">Amount Paid</dt>
                      <dd className="mt-0.5 font-semibold text-green-700">{formatCurrency(invoice.amount_paid)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-gray-500">Balance</dt>
                      <dd className={`mt-0.5 font-bold ${invoice.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                        {formatCurrency(invoice.balance)}
                      </dd>
                    </div>
                    {invoice.payment_method && (
                      <div>
                        <dt className="text-xs font-medium text-gray-500">Payment Method</dt>
                        <dd className="mt-0.5 text-gray-900">{invoice.payment_method}</dd>
                      </div>
                    )}
                  </dl>
                  {invoice.notes && <p className="mt-4 text-sm text-gray-600"><strong>Notes:</strong> {invoice.notes}</p>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ─── MODALS ─── */}

      {/* Triage Modal */}
      <Modal isOpen={showTriageModal} onClose={() => setShowTriageModal(false)} title="Set Triage & Assign">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={triageForm.handleSubmit(onTriage)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Triage Level *</label>
            <select className="input-field" {...triageForm.register('triage_level', { required: 'Required' })}>
              <option value="">Select level</option>
              {['Critical', 'Emergent', 'Urgent', 'Less Urgent', 'Non Urgent'].map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Ward</label>
              <input className="input-field" {...triageForm.register('ward')} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Bed Number</label>
              <input className="input-field" {...triageForm.register('bed_number')} />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowTriageModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </Modal>

      {/* Discharge Modal */}
      <Modal isOpen={showDischargeModal} onClose={() => setShowDischargeModal(false)} title="Discharge Patient">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={dischargeForm.handleSubmit(onDischarge)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Discharge Summary *</label>
            <textarea rows={5} className="input-field resize-none"
              {...dischargeForm.register('discharge_summary', { required: 'Required' })}
              placeholder="Summarize treatment, outcome, follow-up instructions..."
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowDischargeModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
              {saving ? 'Discharging…' : 'Discharge Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Vitals Modal */}
      <Modal isOpen={showVitalModal} onClose={() => setShowVitalModal(false)} title="Record Vital Signs" size="lg">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={vitalForm.handleSubmit(onVitals)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {[
              { name: 'temperature', label: 'Temperature (°C)' },
              { name: 'pulse', label: 'Pulse (bpm)' },
              { name: 'respiration_rate', label: 'Respiration Rate' },
              { name: 'systolic_bp', label: 'Systolic BP (mmHg)' },
              { name: 'diastolic_bp', label: 'Diastolic BP (mmHg)' },
              { name: 'spo2', label: 'SpO2 (%)' },
              { name: 'weight', label: 'Weight (kg)' },
              { name: 'height', label: 'Height (cm)' },
              { name: 'pain_score', label: 'Pain Score (0-10)' },
            ].map(({ name, label }) => (
              <div key={name}>
                <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
                <input type="number" step="any" className="input-field"
                  {...vitalForm.register(name as Parameters<typeof vitalForm.register>[0])}
                />
              </div>
            ))}
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
              <textarea rows={2} className="input-field resize-none" {...vitalForm.register('notes')} />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowVitalModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Vitals'}</button>
          </div>
        </form>
      </Modal>

      {/* Diagnosis Modal */}
      <Modal isOpen={showDiagnosisModal} onClose={() => setShowDiagnosisModal(false)} title="Add Diagnosis" size="lg">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={diagnosisForm.handleSubmit(onDiagnosis)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Description *</label>
            <input className="input-field" {...diagnosisForm.register('description', { required: 'Required' })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Type *</label>
              <select className="input-field" {...diagnosisForm.register('diagnosis_type', { required: 'Required' })}>
                <option value="">Select type</option>
                {['Primary', 'Secondary', 'Tertiary', 'Differential'].map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">ICD-10 Code</label>
              <input className="input-field" {...diagnosisForm.register('icd10_code')} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Consultation Notes</label>
            <textarea rows={3} className="input-field resize-none" {...diagnosisForm.register('consultation_notes')} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Treatment Plan</label>
            <textarea rows={3} className="input-field resize-none" {...diagnosisForm.register('treatment_plan')} />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowDiagnosisModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Add Diagnosis'}</button>
          </div>
        </form>
      </Modal>

      {/* Prescription Modal */}
      <Modal isOpen={showRxModal} onClose={() => setShowRxModal(false)} title="Add Prescription" size="lg">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={rxForm.handleSubmit(onRx)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Medication *</label>
            <select className="input-field" {...rxForm.register('medication_id', { required: 'Required' })}>
              <option value="">Select medication</option>
              {medications.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.generic_name} {m.brand_name ? `(${m.brand_name})` : ''} — {m.dosage_form} {m.strength}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Dosage *</label>
              <input className="input-field" placeholder="e.g. 500mg" {...rxForm.register('dosage', { required: 'Required' })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Frequency *</label>
              <input className="input-field" placeholder="e.g. 3x daily" {...rxForm.register('frequency', { required: 'Required' })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Duration *</label>
              <input className="input-field" placeholder="e.g. 7 days" {...rxForm.register('duration', { required: 'Required' })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Route *</label>
              <select className="input-field" {...rxForm.register('route', { required: 'Required' })}>
                <option value="">Select route</option>
                {['Oral', 'IV', 'IM', 'SC', 'Topical', 'Inhalation', 'Other'].map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Instructions</label>
            <input className="input-field" {...rxForm.register('instructions')} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Special Notes</label>
            <textarea rows={2} className="input-field resize-none" {...rxForm.register('special_notes')} />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowRxModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Add Prescription'}</button>
          </div>
        </form>
      </Modal>

      {/* Nursing Note Modal */}
      <Modal isOpen={showNursingModal} onClose={() => setShowNursingModal(false)} title="Add Nursing Note">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={nursingForm.handleSubmit(onNursing)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Note Type *</label>
            <select className="input-field" {...nursingForm.register('note_type', { required: 'Required' })}>
              <option value="">Select type</option>
              {['General', 'Shift Handover', 'Medication Admin', 'Wound Care', 'Observation'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Note *</label>
            <textarea rows={5} className="input-field resize-none" {...nursingForm.register('note', { required: 'Required' })} />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowNursingModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Add Note'}</button>
          </div>
        </form>
      </Modal>

      {/* Invoice Modal */}
      <Modal isOpen={showInvoiceModal} onClose={() => setShowInvoiceModal(false)} title="Create Invoice">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <form onSubmit={invoiceForm.handleSubmit(onInvoice)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Total Amount (₦) *</label>
              <input type="number" step="0.01" className="input-field" {...invoiceForm.register('total_amount', { required: 'Required' })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Discount (₦)</label>
              <input type="number" step="0.01" className="input-field" {...invoiceForm.register('discount')} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Tax (₦)</label>
              <input type="number" step="0.01" className="input-field" {...invoiceForm.register('tax')} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
            <textarea rows={2} className="input-field resize-none" {...invoiceForm.register('notes')} />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowInvoiceModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating…' : 'Create Invoice'}</button>
          </div>
        </form>
      </Modal>

      {/* Payment Modal */}
      <Modal isOpen={showPaymentModal} onClose={() => setShowPaymentModal(false)} title="Record Payment">
        {formError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        {invoice && (
          <p className="mb-4 text-sm text-gray-600">
            Balance due: <strong className="text-red-600">{formatCurrency(invoice.balance)}</strong>
          </p>
        )}
        <form onSubmit={paymentForm.handleSubmit(onPayment)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Amount Paid (₦) *</label>
              <input type="number" step="0.01" className="input-field" {...paymentForm.register('amount_paid', { required: 'Required' })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Payment Method *</label>
              <select className="input-field" {...paymentForm.register('payment_method', { required: 'Required' })}>
                <option value="">Select method</option>
                {['HMO', 'Salary Deduction', 'Card', 'Transfer'].map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
          {(watchPayMethod === 'HMO' || watchPayMethod === 'Salary Deduction') && (
            <div className="rounded-lg bg-blue-50 px-3 py-2.5 text-xs text-blue-700">
              This payment will be sent to <strong>HR for approval</strong> before it is cleared. The invoice will remain pending until HR approves.
            </div>
          )}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Insurance Claim ID</label>
            <input className="input-field" {...paymentForm.register('insurance_claim_id')} />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowPaymentModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60">
              {saving ? 'Recording…' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
