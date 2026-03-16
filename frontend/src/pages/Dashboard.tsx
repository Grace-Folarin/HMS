import { useEffect, useState } from 'react';
import { Users, UserCheck, ArrowDownToLine, FileText, Receipt, TrendingUp } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { PageLoader } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { dashboardApi } from '../api/dashboard';
import { useAppSelector } from '../store/hooks';
import type { DashboardStats } from '../types';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { admissionStatusBadge, triageBadge } from '../components/Badge';
import PatientDashboard from './PatientDashboard';

export default function DashboardPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await dashboardApi.getStats(user?.location_id ?? undefined);
      setStats(res.data);
    } catch (err: unknown) {
      const e = err as Error;
      setError(e.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'Patient') {
      loadStats();
    }
  }, []);

  if (user?.role === 'Patient') {
    return <PatientDashboard />;
  }

  if (loading) return <PageLoader />;
  if (error) return <ErrorMessage message={error} onRetry={loadStats} />;
  if (!stats) return null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Welcome back, {user?.first_name}. Here's what's happening today.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Patients"
          value={stats.total_patients}
          icon={<Users className="h-6 w-6" />}
          color="blue"
        />
        <StatCard
          title="Active Admissions"
          value={stats.active_admissions}
          icon={<UserCheck className="h-6 w-6" />}
          color="green"
        />
        <StatCard
          title="Discharged Today"
          value={stats.discharged_today}
          icon={<ArrowDownToLine className="h-6 w-6" />}
          color="purple"
        />
        <StatCard
          title="Pending Prescriptions"
          value={stats.pending_prescriptions}
          icon={<FileText className="h-6 w-6" />}
          color="yellow"
        />
        <StatCard
          title="Unpaid Invoices"
          value={stats.unpaid_invoices}
          icon={<Receipt className="h-6 w-6" />}
          color="red"
        />
        <StatCard
          title="Revenue Today"
          value={formatCurrency(stats.total_revenue_today)}
          icon={<TrendingUp className="h-6 w-6" />}
          color="green"
        />
      </div>

      {/* Triage breakdown */}
      {stats.admissions_by_triage && Object.keys(stats.admissions_by_triage).length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="mb-4 text-base font-semibold text-gray-900">Active Admissions by Triage</h2>
          <div className="flex flex-wrap gap-4">
            {Object.entries(stats.admissions_by_triage).map(([level, count]) => (
              <div key={level} className="flex items-center gap-2">
                {triageBadge(level)}
                <span className="text-sm font-medium text-gray-700">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent admissions */}
      {stats.recent_admissions && stats.recent_admissions.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="text-base font-semibold text-gray-900">Recent Admissions</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {['Patient', 'Chief Complaint', 'Triage', 'Ward/Bed', 'Status', 'Admitted'].map((h) => (
                    <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {stats.recent_admissions.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                      {a.patient_name ?? `Patient #${a.patient_id}`}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 max-w-[200px] truncate">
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
