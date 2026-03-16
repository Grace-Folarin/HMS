import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Plus, Search, Eye, KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import { patientsApi } from '../../api/patients';
import { useAppSelector } from '../../store/hooks';
import type { Patient } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { formatAge } from '../../utils/formatters';

type PatientForm = {
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  phone: string;
  staff_category?: string;
  email?: string;
  address?: string;
  blood_group?: string;
  genotype?: string;
  next_of_kin_name?: string;
  next_of_kin_phone?: string;
  next_of_kin_relation?: string;
};

type GrantPortalForm = { email: string; password: string };
type UpdatePortalForm = { email?: string; newPassword?: string };

const inputCls = 'input-field';
const labelCls = 'mb-1 block text-sm font-medium text-gray-700';

export default function PatientsPage() {
  const navigate = useNavigate();
  const { user } = useAppSelector((s) => s.auth);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Register patient modal
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, reset, formState: { errors } } = useForm<PatientForm>();

  // Portal access modal
  const [portalTarget, setPortalTarget] = useState<Patient | null>(null);
  const [showPortalModal, setShowPortalModal] = useState(false);
  const [portalSaving, setPortalSaving] = useState(false);
  const [portalError, setPortalError] = useState('');
  const grantForm = useForm<GrantPortalForm>();
  const updateForm = useForm<UpdatePortalForm>();

  const canManagePortal = ['Receptionist', 'LocationAdmin', 'SuperAdmin'].includes(user?.role ?? '');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await patientsApi.list({
        page,
        limit: 15,
        search: search || undefined,
      });
      setPatients(res.data);
      setTotalPages(res.pagination.totalPages);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const onSubmit = async (data: PatientForm) => {
    try {
      setSaving(true);
      setFormError('');
      await patientsApi.create({ ...data, location_id: user?.location_id ?? 1 } as Parameters<typeof patientsApi.create>[0]);
      setShowModal(false);
      reset();
      load();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to register patient');
    } finally {
      setSaving(false);
    }
  };

  const openPortalModal = (p: Patient) => {
    setPortalTarget(p);
    setPortalError('');
    grantForm.reset();
    updateForm.reset();
    setShowPortalModal(true);
  };

  const onGrantPortal = async (data: GrantPortalForm) => {
    if (!portalTarget) return;
    try {
      setPortalSaving(true);
      setPortalError('');
      const res = await patientsApi.grantPortalAccess(portalTarget.id, data);
      // update patient in list
      setPatients((prev) => prev.map((p) => p.id === portalTarget.id ? res.data : p));
      setShowPortalModal(false);
    } catch (err: unknown) {
      setPortalError((err as Error).message || 'Failed to grant portal access');
    } finally {
      setPortalSaving(false);
    }
  };

  const onUpdatePortal = async (data: UpdatePortalForm) => {
    if (!portalTarget) return;
    if (!data.email && !data.newPassword) {
      setPortalError('Provide a new email or password');
      return;
    }
    try {
      setPortalSaving(true);
      setPortalError('');
      const res = await patientsApi.updatePortalAccess(portalTarget.id, data);
      setPatients((prev) => prev.map((p) => p.id === portalTarget.id ? res.data : p));
      setShowPortalModal(false);
    } catch (err: unknown) {
      setPortalError((err as Error).message || 'Failed to update portal access');
    } finally {
      setPortalSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Patients</h1>
          <p className="mt-1 text-sm text-gray-500">Manage patient records</p>
        </div>
        {['Receptionist', 'LocationAdmin', 'SuperAdmin'].includes(user?.role ?? '') && (
          <button
            onClick={() => { setShowModal(true); setFormError(''); reset(); }}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Register Patient
          </button>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by name, MRN, or phone..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {loading ? (
          <PageLoader />
        ) : error ? (
          <ErrorMessage message={error} onRetry={load} />
        ) : patients.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">No patients found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {['MRN', 'Name', 'Age', 'Gender', 'Category', 'Phone', 'Portal', 'Actions'].map((h) => (
                      <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-mono font-medium text-blue-600">{p.mrn}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                        {p.first_name} {p.last_name}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {formatAge(p.date_of_birth)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">{p.gender}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {(p as unknown as Record<string, string>).staff_category ? (
                          <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                            {(p as unknown as Record<string, string>).staff_category}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">{p.phone}</td>
                      <td className="whitespace-nowrap px-6 py-4">
                        {p.has_portal_access ? (
                          <span className="flex items-center gap-1 text-xs font-medium text-green-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-gray-400">
                            <ShieldOff className="h-3.5 w-3.5" />
                            None
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => navigate(`/patients/${p.id}`)}
                            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
                          >
                            <Eye className="h-4 w-4" />
                            View
                          </button>
                          {canManagePortal && (
                            <button
                              onClick={() => openPortalModal(p)}
                              className="flex items-center gap-1 text-sm text-purple-600 hover:text-purple-800"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              {p.has_portal_access ? 'Edit Access' : 'Grant Access'}
                            </button>
                          )}
                        </div>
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

      {/* Register Patient Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Register New Patient" size="xl">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>First Name *</label>
              <input className={inputCls} {...register('first_name', { required: 'Required' })} />
              {errors.first_name && <p className="mt-1 text-xs text-red-600">{errors.first_name.message}</p>}
            </div>
            <div>
              <label className={labelCls}>Last Name *</label>
              <input className={inputCls} {...register('last_name', { required: 'Required' })} />
              {errors.last_name && <p className="mt-1 text-xs text-red-600">{errors.last_name.message}</p>}
            </div>
            <div>
              <label className={labelCls}>Date of Birth *</label>
              <input type="date" className={inputCls} {...register('date_of_birth', { required: 'Required' })} />
              {errors.date_of_birth && <p className="mt-1 text-xs text-red-600">{errors.date_of_birth.message}</p>}
            </div>
            <div>
              <label className={labelCls}>Gender *</label>
              <select className={inputCls} {...register('gender', { required: 'Required' })}>
                <option value="">Select gender</option>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
              {errors.gender && <p className="mt-1 text-xs text-red-600">{errors.gender.message}</p>}
            </div>
            <div>
              <label className={labelCls}>Staff Category</label>
              <select className={inputCls} {...register('staff_category')}>
                <option value="">— External / Non-staff —</option>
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
            </div>
            <div>
              <label className={labelCls}>Phone *</label>
              <input className={inputCls} {...register('phone', { required: 'Required' })} />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input type="email" className={inputCls} {...register('email')} />
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Address</label>
              <input className={inputCls} {...register('address')} />
            </div>
            <div>
              <label className={labelCls}>Blood Group</label>
              <select className={inputCls} {...register('blood_group')}>
                <option value="">Select</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg}>{bg}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Genotype</label>
              <select className={inputCls} {...register('genotype')}>
                <option value="">Select</option>
                {['AA', 'AS', 'AC', 'SS', 'SC', 'CC'].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Next of Kin Name</label>
              <input className={inputCls} {...register('next_of_kin_name')} />
            </div>
            <div>
              <label className={labelCls}>Next of Kin Phone</label>
              <input className={inputCls} {...register('next_of_kin_phone')} />
            </div>
            <div>
              <label className={labelCls}>Next of Kin Relationship</label>
              <input className={inputCls} {...register('next_of_kin_relation')} />
            </div>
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
              {saving ? 'Registering…' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Portal Access Modal */}
      {portalTarget && (
        <Modal
          isOpen={showPortalModal}
          onClose={() => setShowPortalModal(false)}
          title={portalTarget.has_portal_access ? 'Edit Portal Access' : 'Grant Portal Access'}
          size="md"
        >
          <p className="mb-4 text-sm text-gray-600">
            Patient: <span className="font-medium text-gray-900">{portalTarget.first_name} {portalTarget.last_name}</span>
            {' '}({portalTarget.mrn})
          </p>
          {portalTarget.has_portal_access && portalTarget.portal_email && (
            <p className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
              Current login: <span className="font-medium">{portalTarget.portal_email}</span>
            </p>
          )}
          {portalError && (
            <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{portalError}</div>
          )}

          {!portalTarget.has_portal_access ? (
            /* Grant access form */
            <form onSubmit={grantForm.handleSubmit(onGrantPortal)} className="space-y-4">
              <div>
                <label className={labelCls}>Email *</label>
                <input
                  type="email"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  {...grantForm.register('email', { required: 'Email is required' })}
                />
                {grantForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-red-600">{grantForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <label className={labelCls}>Password *</label>
                <input
                  type="password"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  {...grantForm.register('password', { required: 'Password is required', minLength: { value: 8, message: 'Min 8 characters' } })}
                />
                {grantForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-600">{grantForm.formState.errors.password.message}</p>
                )}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPortalModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={portalSaving}
                  className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-60"
                >
                  {portalSaving ? 'Granting…' : 'Grant Access'}
                </button>
              </div>
            </form>
          ) : (
            /* Update access form */
            <form onSubmit={updateForm.handleSubmit(onUpdatePortal)} className="space-y-4">
              <div>
                <label className={labelCls}>New Email</label>
                <input
                  type="email"
                  placeholder="Leave blank to keep current"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  {...updateForm.register('email')}
                />
              </div>
              <div>
                <label className={labelCls}>New Password</label>
                <input
                  type="password"
                  placeholder="Leave blank to keep current"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  {...updateForm.register('newPassword', { minLength: { value: 8, message: 'Min 8 characters' } })}
                />
                {updateForm.formState.errors.newPassword && (
                  <p className="mt-1 text-xs text-red-600">{updateForm.formState.errors.newPassword.message}</p>
                )}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPortalModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={portalSaving}
                  className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-60"
                >
                  {portalSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
