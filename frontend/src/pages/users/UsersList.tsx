import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Search, Pencil, UserX } from 'lucide-react';
import { usersApi } from '../../api/users';
import { locationsApi } from '../../api/locations';
import { useAppSelector } from '../../store/hooks';
import type { User, Role, Location } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { Badge } from '../../components/Badge';
import { formatDate, formatDateTime } from '../../utils/formatters';

type CreateUserForm = {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  role: Role;
  location_id: string;
};

type EditUserForm = {
  first_name: string;
  last_name: string;
  email: string;
  role: Role;
  location_id: string;
};

const inputCls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500';
const labelCls = 'mb-1 block text-sm font-medium text-gray-700';

// Patient role is excluded — patient portal accounts are created via the Patients page
const STAFF_ROLES: Role[] = ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist'];
// LocationAdmin cannot create or assign SuperAdmin role
const LOCATION_ADMIN_ROLES: Role[] = ['LocationAdmin', 'Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist'];

const ALL_DISPLAY_ROLES: Role[] = ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist', 'Patient'];

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'default' | 'purple';

function roleBadge(role: Role) {
  const map: Record<Role, BadgeVariant> = {
    SuperAdmin: 'danger',
    LocationAdmin: 'warning',
    Doctor: 'info',
    Nurse: 'success',
    Pharmacist: 'purple',
    Receptionist: 'default',
    LabTechnician: 'default',
    Patient: 'default',
  };
  return <Badge variant={map[role] ?? 'default'}>{role}</Badge>;
}

export default function UsersPage() {
  const { user: currentUser } = useAppSelector((s) => s.auth);
  const [users, setUsers] = useState<User[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const addForm = useForm<CreateUserForm>();
  const editForm = useForm<EditUserForm>();

  const isSuperAdmin = currentUser?.role === 'SuperAdmin';
  const canManage = currentUser?.role === 'SuperAdmin' || currentUser?.role === 'LocationAdmin';

  // Roles available for creation based on current user's role
  const creatableRoles = isSuperAdmin ? STAFF_ROLES : LOCATION_ADMIN_ROLES;

  // Load locations for the dropdown (SuperAdmin sees all, LocationAdmin sees only theirs)
  useEffect(() => {
    if (!canManage) return;
    locationsApi.list({ limit: 100 }).then((res) => setLocations(res.data)).catch(() => {});
  }, [canManage]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await usersApi.list({
        page,
        limit: 15,
        role: roleFilter || undefined,
        location_id: currentUser?.location_id ?? undefined,
      });
      setUsers(res.data);
      setTotalPages(res.pagination.totalPages);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, currentUser?.location_id]);

  // Client-side search filter
  const filteredUsers = search
    ? users.filter((u) =>
        `${u.first_name} ${u.last_name} ${u.email}`.toLowerCase().includes(search.toLowerCase())
      )
    : users;

  useEffect(() => { load(); }, [load]);

  const onAdd = async (data: CreateUserForm) => {
    try {
      setSaving(true);
      setFormError('');
      await usersApi.create({
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        role: data.role,
        location_id: data.location_id ? Number(data.location_id) : null,
        password: data.password,
      });
      setShowAddModal(false);
      addForm.reset();
      load();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to create user');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (u: User) => {
    setEditTarget(u);
    editForm.reset({
      first_name: u.first_name,
      last_name: u.last_name,
      email: u.email,
      role: u.role,
      location_id: u.location_id ? String(u.location_id) : '',
    });
    setFormError('');
    setShowEditModal(true);
  };

  const onEdit = async (data: EditUserForm) => {
    if (!editTarget) return;
    try {
      setSaving(true);
      setFormError('');
      await usersApi.update(editTarget.id, {
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        role: data.role,
        location_id: data.location_id ? Number(data.location_id) : null,
      });
      setShowEditModal(false);
      load();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (u: User) => {
    if (!window.confirm(`Deactivate ${u.first_name} ${u.last_name}? They will no longer be able to log in.`)) return;
    try {
      await usersApi.deactivate(u.id);
      load();
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to deactivate user');
    }
  };

  const openAddModal = () => {
    setFormError('');
    addForm.reset({
      location_id: currentUser?.location_id ? String(currentUser.location_id) : '',
    });
    setShowAddModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users</h1>
          <p className="mt-1 text-sm text-gray-500">Manage system users and access</p>
        </div>
        {canManage && (
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add User
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Roles</option>
          {ALL_DISPLAY_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {loading ? (
          <PageLoader />
        ) : error ? (
          <ErrorMessage message={error} onRetry={load} />
        ) : filteredUsers.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">No users found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {['Name', 'Email', 'Role', 'Status', 'Last Login', 'Joined', 'Actions'].map((h) => (
                      <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                        {u.first_name} {u.last_name}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">{u.email}</td>
                      <td className="whitespace-nowrap px-6 py-4">{roleBadge(u.role)}</td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <Badge variant={u.is_active ? 'success' : 'danger'}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {formatDateTime(u.last_login)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center gap-3">
                          {canManage && (
                            <button
                              onClick={() => openEdit(u)}
                              className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          )}
                          {canManage && u.is_active && u.id !== currentUser?.id && (
                            <button
                              onClick={() => deactivate(u)}
                              className="flex items-center gap-1 text-sm text-red-600 hover:text-red-800"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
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

      {/* Add User Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add User" size="xl">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        {!isSuperAdmin && (
          <p className="mb-4 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">
            New users will be assigned to your location.
          </p>
        )}
        <form onSubmit={addForm.handleSubmit(onAdd)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>First Name *</label>
              <input className={inputCls} {...addForm.register('first_name', { required: 'Required' })} />
              {addForm.formState.errors.first_name && (
                <p className="mt-1 text-xs text-red-600">{addForm.formState.errors.first_name.message}</p>
              )}
            </div>
            <div>
              <label className={labelCls}>Last Name *</label>
              <input className={inputCls} {...addForm.register('last_name', { required: 'Required' })} />
              {addForm.formState.errors.last_name && (
                <p className="mt-1 text-xs text-red-600">{addForm.formState.errors.last_name.message}</p>
              )}
            </div>
            <div>
              <label className={labelCls}>Email *</label>
              <input type="email" className={inputCls} {...addForm.register('email', { required: 'Required' })} />
              {addForm.formState.errors.email && (
                <p className="mt-1 text-xs text-red-600">{addForm.formState.errors.email.message}</p>
              )}
            </div>
            <div>
              <label className={labelCls}>Password *</label>
              <input
                type="password"
                className={inputCls}
                {...addForm.register('password', { required: 'Required', minLength: { value: 8, message: 'Min 8 characters' } })}
              />
              {addForm.formState.errors.password && (
                <p className="mt-1 text-xs text-red-600">{addForm.formState.errors.password.message}</p>
              )}
            </div>
            <div>
              <label className={labelCls}>Role *</label>
              <select className={inputCls} {...addForm.register('role', { required: 'Required' })}>
                <option value="">Select role</option>
                {creatableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              {addForm.formState.errors.role && (
                <p className="mt-1 text-xs text-red-600">{addForm.formState.errors.role.message}</p>
              )}
            </div>
            <div>
              <label className={labelCls}>Location *</label>
              {isSuperAdmin ? (
                <select className={inputCls} {...addForm.register('location_id', { required: 'Required' })}>
                  <option value="">Select location</option>
                  {locations.map((l) => (
                    <option key={l.id} value={String(l.id)}>{l.name}</option>
                  ))}
                </select>
              ) : (
                <div className={`${inputCls} bg-gray-50 text-gray-500`}>
                  {locations.find((l) => l.id === currentUser?.location_id)?.name ?? `Location ${currentUser?.location_id}`}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Creating…' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit User" size="xl">
        {formError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
        )}
        <form onSubmit={editForm.handleSubmit(onEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>First Name *</label>
              <input className={inputCls} {...editForm.register('first_name', { required: 'Required' })} />
              {editForm.formState.errors.first_name && (
                <p className="mt-1 text-xs text-red-600">{editForm.formState.errors.first_name.message}</p>
              )}
            </div>
            <div>
              <label className={labelCls}>Last Name *</label>
              <input className={inputCls} {...editForm.register('last_name', { required: 'Required' })} />
            </div>
            <div>
              <label className={labelCls}>Email *</label>
              <input type="email" className={inputCls} {...editForm.register('email', { required: 'Required' })} />
            </div>
            <div>
              <label className={labelCls}>Role *</label>
              <select className={inputCls} {...editForm.register('role', { required: 'Required' })}>
                <option value="">Select role</option>
                {creatableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Location *</label>
              {isSuperAdmin ? (
                <select className={inputCls} {...editForm.register('location_id')}>
                  <option value="">Select location</option>
                  {locations.map((l) => (
                    <option key={l.id} value={String(l.id)}>{l.name}</option>
                  ))}
                </select>
              ) : (
                <div className={`${inputCls} bg-gray-50 text-gray-500`}>
                  {locations.find((l) => l.id === editTarget?.location_id)?.name ?? `Location ${editTarget?.location_id}`}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
