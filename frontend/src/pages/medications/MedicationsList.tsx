import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Search, Pencil, Download, Printer } from 'lucide-react';
import { medicationsApi } from '../../api/medications';
import { useAppSelector } from '../../store/hooks';
import type { Medication, DosageForm } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { Badge } from '../../components/Badge';
import { formatCurrency } from '../../utils/formatters';
import { exportToCsv } from '../../utils/exportCsv';

type MedicationForm = {
  generic_name: string;
  brand_name: string;
  dosage_form: DosageForm;
  strength: string;
  stock_quantity: number;
  price_per_unit: number;
  is_active: boolean;
};

const inputCls = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500';
const labelCls = 'mb-1 block text-sm font-medium text-gray-700';

const DOSAGE_FORMS: DosageForm[] = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Inhaler', 'Drops', 'Sachet'];

function stockColor(qty: number) {
  if (qty > 20) return 'text-green-700 font-semibold';
  if (qty >= 5) return 'text-yellow-700 font-semibold';
  return 'text-red-700 font-semibold';
}

export default function MedicationsPage() {
  const { user } = useAppSelector((s) => s.auth);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Medication | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const addForm = useForm<MedicationForm>({ defaultValues: { is_active: true, stock_quantity: 0, price_per_unit: 0 } });
  const editForm = useForm<MedicationForm>();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await medicationsApi.list({
        page,
        limit: 15,
        location_id: user?.location_id ?? undefined,
        search: search || undefined,
      });
      setMedications(res.data);
      setTotalPages(res.pagination.totalPages);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load medications');
    } finally {
      setLoading(false);
    }
  }, [page, search, user?.location_id]);

  useEffect(() => { load(); }, [load]);

  const onAdd = async (data: MedicationForm) => {
    try {
      setSaving(true);
      setFormError('');
      await medicationsApi.create({
        ...data,
        stock_quantity: Number(data.stock_quantity),
        price_per_unit: Number(data.price_per_unit),
        location_id: user?.location_id ?? 1,
        is_active: Boolean(data.is_active),
      });
      setShowAddModal(false);
      addForm.reset({ is_active: true, stock_quantity: 0, price_per_unit: 0 });
      load();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to add medication');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (med: Medication) => {
    setEditTarget(med);
    editForm.reset({
      generic_name: med.generic_name,
      brand_name: med.brand_name ?? '',
      dosage_form: med.dosage_form,
      strength: med.strength,
      stock_quantity: med.stock_quantity,
      price_per_unit: med.price_per_unit,
      is_active: med.is_active,
    });
    setFormError('');
    setShowEditModal(true);
  };

  const onEdit = async (data: MedicationForm) => {
    if (!editTarget) return;
    try {
      setSaving(true);
      setFormError('');
      await medicationsApi.update(editTarget.id, {
        ...data,
        stock_quantity: Number(data.stock_quantity),
        price_per_unit: Number(data.price_per_unit),
        is_active: Boolean(data.is_active),
      });
      setShowEditModal(false);
      load();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to update medication');
    } finally {
      setSaving(false);
    }
  };

  const MedForm = ({ form, onSubmit }: { form: typeof addForm; onSubmit: (data: MedicationForm) => void }) => (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {formError && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Generic Name *</label>
          <input className={inputCls} {...form.register('generic_name', { required: 'Required' })} />
          {form.formState.errors.generic_name && (
            <p className="mt-1 text-xs text-red-600">{form.formState.errors.generic_name.message}</p>
          )}
        </div>
        <div>
          <label className={labelCls}>Brand Name</label>
          <input className={inputCls} {...form.register('brand_name')} />
        </div>
        <div>
          <label className={labelCls}>Dosage Form *</label>
          <select className={inputCls} {...form.register('dosage_form', { required: 'Required' })}>
            <option value="">Select form</option>
            {DOSAGE_FORMS.map((f) => <option key={f}>{f}</option>)}
          </select>
          {form.formState.errors.dosage_form && (
            <p className="mt-1 text-xs text-red-600">{form.formState.errors.dosage_form.message}</p>
          )}
        </div>
        <div>
          <label className={labelCls}>Strength *</label>
          <input className={inputCls} placeholder="e.g. 500mg" {...form.register('strength', { required: 'Required' })} />
          {form.formState.errors.strength && (
            <p className="mt-1 text-xs text-red-600">{form.formState.errors.strength.message}</p>
          )}
        </div>
        <div>
          <label className={labelCls}>Stock Quantity *</label>
          <input type="number" min="0" className={inputCls} {...form.register('stock_quantity', { required: 'Required', min: 0 })} />
        </div>
        <div>
          <label className={labelCls}>Price per Unit (NGN) *</label>
          <input type="number" min="0" step="0.01" className={inputCls} {...form.register('price_per_unit', { required: 'Required', min: 0 })} />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="is_active" {...form.register('is_active')} className="h-4 w-4 rounded border-gray-300 text-blue-600" />
        <label htmlFor="is_active" className="text-sm text-gray-700">Active</label>
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => { setShowAddModal(false); setShowEditModal(false); }}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Medications</h1>
          <p className="mt-1 text-sm text-gray-500">Medication inventory</p>
        </div>
        <div className="flex items-center gap-2">
          {(user?.role === 'Audit' || user?.role === 'SuperAdmin') && medications.length > 0 && (
            <>
              <button
                onClick={() => exportToCsv(
                  'medications',
                  ['Generic Name', 'Brand Name', 'Form', 'Strength', 'Stock', 'Price/Unit (NGN)', 'Status'],
                  medications.map((m) => [
                    m.generic_name, m.brand_name ?? '', m.dosage_form, m.strength,
                    m.stock_quantity, m.price_per_unit, m.is_active ? 'Active' : 'Inactive',
                  ]),
                )}
                className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Printer className="h-4 w-4" />
                Print / PDF
              </button>
            </>
          )}
          {user?.role !== 'Audit' && (
            <button
              onClick={() => { setShowAddModal(true); setFormError(''); addForm.reset({ is_active: true, stock_quantity: 0, price_per_unit: 0 }); }}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Add Medication
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by generic or brand name..."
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
        ) : medications.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">No medications found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {['Generic Name', 'Brand Name', 'Form', 'Strength', 'Stock', 'Price/Unit', 'Status', 'Actions'].map((h) => (
                      <th key={h} className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {medications.map((m) => (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">{m.generic_name}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">{m.brand_name || '—'}</td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <Badge variant="default">{m.dosage_form}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">{m.strength}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm">
                        <span className={stockColor(m.stock_quantity)}>{m.stock_quantity}</span>
                        {m.stock_quantity <= 10 && (
                          <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Low Stock
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-600">
                        {formatCurrency(m.price_per_unit)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <Badge variant={m.is_active ? 'success' : 'default'}>
                          {m.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <button
                          onClick={() => openEdit(m)}
                          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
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

      {/* Add Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Medication" size="xl">
        <MedForm form={addForm} onSubmit={onAdd} />
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Medication" size="xl">
        <MedForm form={editForm} onSubmit={onEdit} />
      </Modal>
    </div>
  );
}
