import { useEffect, useState } from 'react';
import { CalendarDays, Receipt, FileText, Clock } from 'lucide-react';
import { PageLoader } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { useAppSelector } from '../store/hooks';
import { api } from '../api/client';
import { formatDate, formatCurrency } from '../utils/formatters';
import { appointmentStatusBadge } from '../components/Badge';

interface PatientDashboardData {
  patient: {
    id: number;
    first_name: string;
    last_name: string;
    mrn: string;
  } | null;
  upcoming_appointments: {
    id: number;
    appointment_date: string;
    appointment_time: string;
    type: string;
    status: string;
    reason: string | null;
    doctor_name: string;
  }[];
  recent_admissions: {
    id: number;
    chief_complaint: string;
    triage_level: string;
    status: string;
    admitted_at: string;
    discharged_at: string | null;
  }[];
  pending_prescriptions: number;
  unpaid_balance: number;
}

export default function PatientDashboard() {
  const { user } = useAppSelector((s) => s.auth);
  const [data, setData] = useState<PatientDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get<{ data: PatientDashboardData }>('/dashboard/patient');
      setData(res.data);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load your dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <PageLoader />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!data) return null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Welcome back, {user?.first_name}.
          {data.patient && <span className="ml-1 text-gray-400">MRN: {data.patient.mrn}</span>}
        </p>
      </div>

      {/* No patient record linked */}
      {!data.patient && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
          <p className="text-sm font-medium text-amber-800">
            No patient record is linked to your account yet. Please contact the reception desk.
          </p>
        </div>
      )}

      {data.patient && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-2">
                  <CalendarDays className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Upcoming Appts</p>
                  <p className="mt-0.5 text-2xl font-bold text-gray-900">{data.upcoming_appointments.length}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-yellow-50 p-2">
                  <FileText className="h-5 w-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Pending Rx</p>
                  <p className="mt-0.5 text-2xl font-bold text-gray-900">{data.pending_prescriptions}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-purple-50 p-2">
                  <Clock className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Recent Admissions</p>
                  <p className="mt-0.5 text-2xl font-bold text-gray-900">{data.recent_admissions.length}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-red-50 p-2">
                  <Receipt className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Outstanding Balance</p>
                  <p className="mt-0.5 text-lg font-bold text-red-600">{formatCurrency(data.unpaid_balance)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Appointments */}
          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-base font-semibold text-gray-900">Upcoming Appointments</h2>
            </div>
            {data.upcoming_appointments.length === 0 ? (
              <div className="py-10 text-center">
                <CalendarDays className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                <p className="text-sm text-gray-500">No upcoming appointments</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {data.upcoming_appointments.map((appt) => (
                  <div key={appt.id} className="flex items-start justify-between gap-4 px-6 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{appt.type}</p>
                      <p className="text-sm text-gray-600">Dr. {appt.doctor_name}</p>
                      {appt.reason && <p className="mt-0.5 text-xs text-gray-400 truncate">{appt.reason}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-medium text-gray-900">{formatDate(appt.appointment_date)}</p>
                      <p className="text-xs text-gray-500">{appt.appointment_time.slice(0, 5)}</p>
                      <div className="mt-1">{appointmentStatusBadge(appt.status as any)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Admissions */}
          {data.recent_admissions.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white">
              <div className="border-b border-gray-100 px-6 py-4">
                <h2 className="text-base font-semibold text-gray-900">Recent Admissions</h2>
              </div>
              <div className="divide-y divide-gray-100">
                {data.recent_admissions.map((adm) => (
                  <div key={adm.id} className="px-6 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{adm.chief_complaint}</p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          Admitted: {formatDate(adm.admitted_at)}
                          {adm.discharged_at && ` · Discharged: ${formatDate(adm.discharged_at)}`}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                        adm.status === 'Admitted' ? 'bg-blue-50 text-blue-700' :
                        adm.status === 'Discharged' ? 'bg-green-50 text-green-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {adm.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
