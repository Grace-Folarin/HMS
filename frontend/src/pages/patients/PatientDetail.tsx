import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, User, Phone, MapPin, Heart, Calendar, Plus, Eye,
  Clock, Pill, FlaskConical, Stethoscope, Activity, CalendarDays,
} from 'lucide-react';
import { patientsApi } from '../../api/patients';
import { useAppSelector } from '../../store/hooks';
import type { Patient, Admission, TimelineEvent, TimelineEventType } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { admissionStatusBadge, triageBadge } from '../../components/Badge';
import { formatDate, formatDateTime } from '../../utils/formatters';

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
      <dt className="w-36 flex-shrink-0 text-xs font-medium uppercase tracking-wide text-gray-400">
        {label}
      </dt>
      <dd className="text-sm text-gray-800">{value ?? '—'}</dd>
    </div>
  );
}

const TYPE_META: Record<TimelineEventType, { label: string; color: string; icon: React.ReactNode }> = {
  admission:    { label: 'Admission',    color: 'bg-blue-100 text-blue-700',   icon: <User className="h-4 w-4" /> },
  vital:        { label: 'Vitals',       color: 'bg-green-100 text-green-700', icon: <Activity className="h-4 w-4" /> },
  diagnosis:    { label: 'Diagnosis',    color: 'bg-purple-100 text-purple-700', icon: <Stethoscope className="h-4 w-4" /> },
  prescription: { label: 'Prescription', color: 'bg-orange-100 text-orange-700', icon: <Pill className="h-4 w-4" /> },
  lab_order:    { label: 'Lab Order',    color: 'bg-cyan-100 text-cyan-700',   icon: <FlaskConical className="h-4 w-4" /> },
  appointment:  { label: 'Appointment',  color: 'bg-pink-100 text-pink-700',   icon: <CalendarDays className="h-4 w-4" /> },
};

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);

  const [activeTab, setActiveTab] = useState<'overview' | 'timeline'>('overview');

  const [patient,   setPatient]   = useState<Patient | null>(null);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [timeline,  setTimeline]  = useState<TimelineEvent[]>([]);
  const [tlLoading, setTlLoading] = useState(false);
  const [tlError,   setTlError]   = useState('');

  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError('');
      const [patRes, admRes] = await Promise.all([
        patientsApi.getById(Number(id)),
        patientsApi.getAdmissions(Number(id)),
      ]);
      setPatient(patRes.data);
      setAdmissions(admRes.data as Admission[]);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load patient');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadTimeline = useCallback(async () => {
    if (!id) return;
    setTlLoading(true);
    setTlError('');
    try {
      const res = await patientsApi.getTimeline(Number(id));
      setTimeline(res.data);
    } catch (err: unknown) {
      setTlError((err as Error).message || 'Failed to load timeline');
    } finally {
      setTlLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (activeTab === 'timeline' && timeline.length === 0 && !tlLoading) {
      loadTimeline();
    }
  }, [activeTab, timeline.length, tlLoading, loadTimeline]);

  if (loading) return <PageLoader />;
  if (error)   return <ErrorMessage message={error} onRetry={load} />;
  if (!patient) return null;

  const canAdmit = user?.role === 'Receptionist' || user?.role === 'LocationAdmin';

  return (
    <div className="space-y-6">
      {/* Back navigation */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      {/* Patient header card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100">
              <User className="h-7 w-7 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">
                {patient.first_name} {patient.last_name}
              </h1>
              <p className="font-mono text-sm text-blue-600">{patient.mrn}</p>
            </div>
          </div>
          {canAdmit && (
            <Link
              to="/admissions"
              state={{ patient_id: patient.id, patient_name: `${patient.first_name} ${patient.last_name}` }}
              className="flex items-center gap-2 self-start rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              New Admission
            </Link>
          )}
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1 border-b border-gray-100 px-6 py-2">
          {(['overview', 'timeline'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium capitalize transition-colors ${
                activeTab === t
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* ── Overview tab ── */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 px-6 py-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <User className="h-3.5 w-3.5" />
                Personal Information
              </h3>
              <dl className="space-y-2">
                <InfoRow label="Date of Birth" value={formatDate(patient.date_of_birth)} />
                <InfoRow label="Gender"        value={patient.gender} />
                <InfoRow label="Blood Group"   value={patient.blood_group} />
                <InfoRow label="Genotype"      value={patient.genotype} />
              </dl>
            </div>

            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <Phone className="h-3.5 w-3.5" />
                Contact
              </h3>
              <dl className="space-y-2">
                <InfoRow label="Phone" value={patient.phone} />
                <InfoRow label="Email" value={patient.email} />
                <InfoRow
                  label="Address"
                  value={
                    patient.address ? (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-gray-400" />
                        {patient.address}
                      </span>
                    ) : null
                  }
                />
              </dl>
            </div>

            {(patient.next_of_kin_name || patient.next_of_kin_phone) && (
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <Heart className="h-3.5 w-3.5" />
                  Next of Kin
                </h3>
                <dl className="space-y-2">
                  <InfoRow label="Name"         value={patient.next_of_kin_name} />
                  <InfoRow label="Phone"        value={patient.next_of_kin_phone} />
                  <InfoRow label="Relationship" value={patient.next_of_kin_relationship} />
                </dl>
              </div>
            )}

            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <Calendar className="h-3.5 w-3.5" />
                Record Info
              </h3>
              <dl className="space-y-2">
                <InfoRow label="Registered" value={formatDateTime(patient.created_at)} />
              </dl>
            </div>
          </div>
        )}

        {/* ── Timeline tab ── */}
        {activeTab === 'timeline' && (
          <div className="px-6 py-5">
            {tlLoading && (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              </div>
            )}
            {tlError && (
              <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                {tlError}
              </div>
            )}
            {!tlLoading && !tlError && timeline.length === 0 && (
              <p className="text-center text-sm text-gray-400 py-12">No timeline events found.</p>
            )}
            {!tlLoading && timeline.length > 0 && (
              <ol className="relative border-l border-gray-200 ml-3 space-y-6">
                {timeline.map((event, i) => {
                  const meta = TYPE_META[event.type] ?? {
                    label: event.type, color: 'bg-gray-100 text-gray-600', icon: <Clock className="h-4 w-4" />,
                  };
                  return (
                    <li key={i} className="ml-6">
                      <span className="absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-white bg-white shadow">
                        <span className={`flex h-6 w-6 items-center justify-center rounded-full ${meta.color}`}>
                          {meta.icon}
                        </span>
                      </span>
                      <div className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${meta.color}`}>
                            {meta.label}
                          </span>
                          {event.status && (
                            <span className="text-xs text-gray-400">· {event.status}</span>
                          )}
                          {event.extra && (
                            <span className="text-xs text-gray-400">· {event.extra}</span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-800">{event.title}</p>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs text-gray-400">
                          <span>{formatDateTime(event.event_time)}</span>
                          {event.actor && <span>by {event.actor}</span>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Admission history — visible only in overview */}
      {activeTab === 'overview' && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-6 py-4">
            <h2 className="text-base font-semibold text-gray-900">Admission History</h2>
            <p className="text-sm text-gray-500">
              {admissions.length === 0
                ? 'No admissions on record'
                : `${admissions.length} admission${admissions.length !== 1 ? 's' : ''}`}
            </p>
          </div>

          {admissions.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-500">
              This patient has no admissions yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100">
                <thead className="bg-gray-50">
                  <tr>
                    {['Chief Complaint', 'Triage', 'Ward / Bed', 'Status', 'Admitted', 'Discharged', ''].map((h) => (
                      <th
                        key={h}
                        className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {admissions.map((a) => (
                    <tr key={a.id} className="hover:bg-gray-50">
                      <td className="max-w-[220px] truncate px-6 py-4 text-sm text-gray-700">
                        {a.chief_complaint}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        {triageBadge(a.triage_level)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {a.ward ? `${a.ward}${a.bed_number ? ` / ${a.bed_number}` : ''}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        {admissionStatusBadge(a.status)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {formatDateTime(a.admitted_at)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {a.discharged_at ? formatDateTime(a.discharged_at) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <Link
                          to={`/admissions/${a.id}`}
                          className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
