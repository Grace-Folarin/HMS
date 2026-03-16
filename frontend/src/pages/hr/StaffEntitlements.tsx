import { useEffect, useState, useCallback } from 'react';
import { Users, ShieldCheck, Wallet, Search, Briefcase, Building2 } from 'lucide-react';
import { hrApi, STAFF_CATEGORIES, HR_APPROVAL_CATEGORIES } from '../../api/hr';
import type { CompanyStaffPatient } from '../../api/hr';
import { useAppSelector } from '../../store/hooks';
import type { User } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Badge } from '../../components/Badge';

type MainTab = 'hospital' | 'company';

function categoryBadge(cat: string | null) {
  if (!cat) return <span className="text-xs text-gray-400">None (External)</span>;
  const needsHR = (HR_APPROVAL_CATEGORIES as string[]).includes(cat);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        needsHR
          ? 'bg-orange-100 text-orange-700'
          : 'bg-green-100 text-green-700'
      }`}
    >
      {cat}
    </span>
  );
}

export default function StaffEntitlementsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [mainTab, setMainTab] = useState<MainTab>('hospital');

  // ── Hospital staff state ───────────────────────────────────────────────────
  const [staff, setStaff]         = useState<User[]>([]);
  const [filtered, setFiltered]   = useState<User[]>([]);
  const [search, setSearch]       = useState('');
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [toggling, setToggling]   = useState<Record<number, boolean>>({});

  // ── Company staff state ────────────────────────────────────────────────────
  const [companyStaff, setCompanyStaff]       = useState<CompanyStaffPatient[]>([]);
  const [filteredCompany, setFilteredCompany] = useState<CompanyStaffPatient[]>([]);
  const [companySearch, setCompanySearch]     = useState('');
  const [companyLoading, setCompanyLoading]   = useState(true);
  const [companyError, setCompanyError]       = useState('');
  const [updating, setUpdating]               = useState<Record<number, boolean>>({});

  // ── Loaders ────────────────────────────────────────────────────────────────
  const loadHospitalStaff = useCallback(async () => {
    try {
      setLoading(true); setError('');
      const res = await hrApi.listEntitlements();
      setStaff(res.data); setFiltered(res.data);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load hospital staff');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCompanyStaff = useCallback(async () => {
    try {
      setCompanyLoading(true); setCompanyError('');
      const res = await hrApi.listCompanyStaff();
      setCompanyStaff(res.data); setFilteredCompany(res.data);
    } catch (err: unknown) {
      setCompanyError((err as Error).message || 'Failed to load company staff');
    } finally {
      setCompanyLoading(false);
    }
  }, []);

  useEffect(() => { loadHospitalStaff(); }, [loadHospitalStaff]);
  useEffect(() => { loadCompanyStaff(); }, [loadCompanyStaff]);

  // ── Filters ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(
      staff.filter((s) =>
        !q ||
        `${s.first_name} ${s.last_name}`.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q),
      ),
    );
  }, [search, staff]);

  useEffect(() => {
    const q = companySearch.toLowerCase();
    setFilteredCompany(
      companyStaff.filter((p) =>
        !q ||
        `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        (p.staff_category ?? '').toLowerCase().includes(q),
      ),
    );
  }, [companySearch, companyStaff]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const toggle = async (
    staffUser: User,
    field: 'hmo_entitled' | 'salary_deduction',
    value: boolean,
  ) => {
    setToggling((p) => ({ ...p, [staffUser.id]: true }));
    try {
      const updated = await hrApi.updateEntitlements(staffUser.id, { [field]: value });
      setStaff((prev) => prev.map((s) => (s.id === staffUser.id ? updated.data : s)));
    } catch {
      // silently ignore — UI will reflect correct state on next load
    } finally {
      setToggling((p) => ({ ...p, [staffUser.id]: false }));
    }
  };

  const handleCategoryChange = async (patient: CompanyStaffPatient, newCat: string) => {
    const val = newCat === '' ? null : newCat;
    setUpdating((p) => ({ ...p, [patient.id]: true }));
    try {
      const res = await hrApi.updateCompanyStaffCategory(patient.id, val);
      setCompanyStaff((prev) =>
        prev.map((p) => (p.id === patient.id ? { ...p, staff_category: res.data.staff_category } : p)),
      );
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to update category');
    } finally {
      setUpdating((p) => ({ ...p, [patient.id]: false }));
    }
  };

  const roleBadge = (role: string) => {
    const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'purple'> = {
      Doctor: 'info', Nurse: 'success', Pharmacist: 'purple',
      Receptionist: 'default', LabTechnician: 'warning',
      LocationAdmin: 'info', HR: 'purple', Audit: 'warning',
    };
    return <Badge variant={map[role] ?? 'default'}>{role}</Badge>;
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Users className="h-6 w-6 text-purple-600" />
          Staff Management
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage hospital staff entitlements and company employee staff categories
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setMainTab('hospital')}
          className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
            mainTab === 'hospital'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Hospital Staff
        </button>
        <button
          onClick={() => setMainTab('company')}
          className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
            mainTab === 'company'
              ? 'border-purple-600 text-purple-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Briefcase className="h-4 w-4" />
          Company Staff (Patients)
        </button>
      </div>

      {/* ── HOSPITAL STAFF TAB ─────────────────────────────────────────────── */}
      {mainTab === 'hospital' && (
        <>
          {loading ? <PageLoader /> : error ? (
            <ErrorMessage message={error} onRetry={loadHospitalStaff} />
          ) : (
            <>
              {/* Search */}
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, email or role…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Summary */}
              <div className="flex gap-4">
                <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-4 py-2">
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-700">
                    HMO: {staff.filter((s) => s.hmo_entitled).length}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-green-50 px-4 py-2">
                  <Wallet className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium text-green-700">
                    Salary Deduction: {staff.filter((s) => s.salary_deduction).length}
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Staff Member</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Role</th>
                      <th className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">HMO Entitled</th>
                      <th className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Salary Deduction</th>
                      <th className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-sm text-gray-500">No staff members found</td>
                      </tr>
                    ) : (
                      filtered.map((s) => (
                        <tr key={s.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <p className="font-medium text-gray-900">{s.first_name} {s.last_name}</p>
                            <p className="text-xs text-gray-500">{s.email}</p>
                          </td>
                          <td className="px-6 py-4">{roleBadge(s.role)}</td>
                          <td className="px-6 py-4 text-center">
                            <button
                              onClick={() => toggle(s, 'hmo_entitled', !s.hmo_entitled)}
                              disabled={toggling[s.id]}
                              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 ${s.hmo_entitled ? 'bg-purple-600' : 'bg-gray-200'}`}
                            >
                              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform ${s.hmo_entitled ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <button
                              onClick={() => toggle(s, 'salary_deduction', !s.salary_deduction)}
                              disabled={toggling[s.id]}
                              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 ${s.salary_deduction ? 'bg-green-600' : 'bg-gray-200'}`}
                            >
                              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform ${s.salary_deduction ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <Badge variant={s.is_active ? 'success' : 'danger'}>
                              {s.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* ── COMPANY STAFF TAB ──────────────────────────────────────────────── */}
      {mainTab === 'company' && (
        <>
          {companyLoading ? <PageLoader /> : companyError ? (
            <ErrorMessage message={companyError} onRetry={loadCompanyStaff} />
          ) : (
            <>
              {/* Legend */}
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                <strong>Staff categories determine appointment routing:</strong>&nbsp;
                <span className="inline-flex items-center rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700 mx-1">Casual Staff → Supervisor</span>
                require HR approval before reaching a doctor.&nbsp;
                <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 mx-1">Manager → Group Head</span>
                go directly to the doctor.
              </div>

              {/* Summary chips */}
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 rounded-lg bg-orange-50 px-4 py-2">
                  <span className="text-sm font-medium text-orange-700">
                    Requires HR Approval: {companyStaff.filter((p) => p.staff_category && (HR_APPROVAL_CATEGORIES as string[]).includes(p.staff_category)).length}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-green-50 px-4 py-2">
                  <span className="text-sm font-medium text-green-700">
                    Direct to Doctor: {companyStaff.filter((p) => p.staff_category && !(HR_APPROVAL_CATEGORIES as string[]).includes(p.staff_category)).length}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-gray-50 px-4 py-2">
                  <span className="text-sm font-medium text-gray-600">
                    External / No Category: {companyStaff.filter((p) => !p.staff_category).length}
                  </span>
                </div>
              </div>

              {/* Search */}
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, MRN or category…"
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Patient / Employee</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">MRN</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Current Category</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Change Category</th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {filteredCompany.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-sm text-gray-500">No patients found</td>
                      </tr>
                    ) : (
                      filteredCompany.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <p className="font-medium text-gray-900">{p.first_name} {p.last_name}</p>
                            <p className="text-xs text-gray-500">{p.gender} · {p.phone}</p>
                          </td>
                          <td className="px-6 py-4 font-mono text-sm text-gray-700">{p.mrn}</td>
                          <td className="px-6 py-4">{categoryBadge(p.staff_category)}</td>
                          <td className="px-6 py-4">
                            <select
                              value={p.staff_category ?? ''}
                              disabled={updating[p.id]}
                              onChange={(e) => handleCategoryChange(p, e.target.value)}
                              className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
                            >
                              <option value="">None (External)</option>
                              <optgroup label="Requires HR Approval">
                                <option>Casual Staff</option>
                                <option>Permanent Staff</option>
                                <option>Officer</option>
                                <option>Supervisor</option>
                              </optgroup>
                              <optgroup label="Direct to Doctor">
                                <option>Manager</option>
                                <option>Senior Manager</option>
                                <option>Executive Director</option>
                                <option>Director</option>
                                <option>Group Head</option>
                              </optgroup>
                            </select>
                            {updating[p.id] && (
                              <span className="ml-2 text-xs text-gray-400">Saving…</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">{p.location_name}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
