import { useEffect, useState, useCallback } from 'react';
import { Building2, Plus, Edit, PowerOff, Power, Search } from 'lucide-react';
import { locationsApi } from '../../api/locations';
import { useAppSelector } from '../../store/hooks';
import type { Location } from '../../types';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { formatDateTime } from '../../utils/formatters';

interface LocationFormData {
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  country: string;
  phone: string;
  email: string;
}

const EMPTY_FORM: LocationFormData = {
  name: '', code: '', address: '', city: '', state: '',
  country: 'Nigeria', phone: '', email: '',
};

export default function LocationsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [search, setSearch]       = useState('');

  const [showModal, setShowModal]   = useState(false);
  const [editing, setEditing]       = useState<Location | null>(null);
  const [form, setForm]             = useState<LocationFormData>(EMPTY_FORM);
  const [saving, setSaving]         = useState(false);
  const [formError, setFormError]   = useState('');

  const isSuperAdmin = user?.role === 'SuperAdmin';

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await locationsApi.list({ limit: 100 });
      setLocations(res.data as unknown as Location[]);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load locations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = locations.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.code.toLowerCase().includes(search.toLowerCase()),
  );

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  }

  function openEdit(loc: Location) {
    setEditing(loc);
    setForm({
      name: loc.name, code: loc.code,
      address: loc.address ?? '', city: loc.city ?? '',
      state: loc.state ?? '', country: loc.country,
      phone: loc.phone ?? '', email: loc.email ?? '',
    });
    setFormError('');
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await locationsApi.update(editing.id, form);
      } else {
        await locationsApi.create(form);
      }
      setShowModal(false);
      load();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to save location');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(loc: Location) {
    try {
      if (loc.is_active) {
        await locationsApi.deactivate(loc.id);
      } else {
        await locationsApi.activate(loc.id);
      }
      load();
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to update status');
    }
  }

  const field = (key: keyof LocationFormData, label: string, opts?: { required?: boolean; placeholder?: string }) => (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {label}{opts?.required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type="text"
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        placeholder={opts?.placeholder}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        required={opts?.required}
      />
    </div>
  );

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <LoadingSpinner size="lg" />
    </div>
  );
  if (error) return <ErrorMessage message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Locations</h1>
          <p className="text-sm text-gray-500">{locations.length} facilit{locations.length !== 1 ? 'ies' : 'y'}</p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Location
          </button>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search locations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((loc) => (
          <div
            key={loc.id}
            className={`rounded-xl border bg-white p-5 shadow-sm ${
              loc.is_active ? 'border-gray-200' : 'border-gray-100 opacity-60'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-full ${
                  loc.is_active ? 'bg-blue-100' : 'bg-gray-100'
                }`}>
                  <Building2 className={`h-5 w-5 ${loc.is_active ? 'text-blue-600' : 'text-gray-400'}`} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{loc.name}</p>
                  <p className="text-xs font-mono text-blue-600">{loc.code}</p>
                </div>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                loc.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
              }`}>
                {loc.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div className="mt-4 space-y-1 text-sm text-gray-600">
              {loc.city && <p>{loc.city}{loc.state ? `, ${loc.state}` : ''}</p>}
              {loc.phone && <p>{loc.phone}</p>}
              {loc.email && <p className="truncate">{loc.email}</p>}
            </div>

            <div className="mt-4 flex gap-4 text-sm">
              <div>
                <span className="text-xs text-gray-400">Staff</span>
                <p className="font-semibold text-gray-900">{loc.total_staff}</p>
              </div>
              <div>
                <span className="text-xs text-gray-400">Patients</span>
                <p className="font-semibold text-gray-900">{loc.total_patients}</p>
              </div>
              <div className="text-xs text-gray-400 self-end ml-auto">
                Added {formatDateTime(loc.created_at)}
              </div>
            </div>

            {isSuperAdmin && (
              <div className="mt-4 flex gap-2 border-t border-gray-100 pt-3">
                <button
                  onClick={() => openEdit(loc)}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                >
                  <Edit className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => handleToggle(loc)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    loc.is_active
                      ? 'border border-red-200 text-red-600 hover:bg-red-50'
                      : 'border border-green-200 text-green-600 hover:bg-green-50'
                  }`}
                >
                  {loc.is_active ? (
                    <><PowerOff className="h-3.5 w-3.5" />Deactivate</>
                  ) : (
                    <><Power className="h-3.5 w-3.5" />Activate</>
                  )}
                </button>
              </div>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full py-12 text-center text-sm text-gray-500">
            No locations found.
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">
                {editing ? 'Edit Location' : 'Add Location'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
              {formError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{formError}</p>
              )}

              <div className="grid grid-cols-2 gap-3">
                {field('name', 'Location Name', { required: true, placeholder: 'General Hospital Lagos' })}
                {field('code', 'Code', { required: true, placeholder: 'GHL' })}
              </div>
              {field('address', 'Address', { placeholder: '123 Main Street' })}
              <div className="grid grid-cols-3 gap-3">
                {field('city',    'City',    { placeholder: 'Lagos' })}
                {field('state',   'State',   { placeholder: 'Lagos State' })}
                {field('country', 'Country', { required: true })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {field('phone', 'Phone', { placeholder: '+234...' })}
                {field('email', 'Email', { placeholder: 'info@hospital.com' })}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
