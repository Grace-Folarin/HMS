import { useEffect, useState, useCallback } from 'react';
import { Package, Plus, AlertTriangle, ChevronLeft, ChevronRight, History, X } from 'lucide-react';
import { inventoryApi } from '../../api/inventory';
import { useAppSelector } from '../../store/hooks';
import type { InventoryItem, InventoryTransaction, TransactionType } from '../../types';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { formatDateTime, formatCurrency } from '../../utils/formatters';

const TXN_TYPES: TransactionType[] = ['Received', 'Dispensed', 'Adjusted', 'Expired', 'Returned'];

function StockBar({ item }: { item: InventoryItem }) {
  if (item.min_stock <= 0) return null;
  const pct = Math.min(100, Math.round((item.current_stock / (item.min_stock * 3)) * 100));
  const colour = item.low_stock ? 'bg-red-500' : pct < 60 ? 'bg-yellow-400' : 'bg-green-500';
  return (
    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
      <div className={`h-full rounded-full transition-all ${colour}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function InventoryPage() {
  const { user } = useAppSelector((s) => s.auth);
  const isAdmin = user?.role === 'SuperAdmin' || user?.role === 'LocationAdmin';

  const [items, setItems]         = useState<InventoryItem[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [page, setPage]           = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch]       = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Item modal (create/edit)
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem]     = useState<InventoryItem | null>(null);
  const [itemForm, setItemForm] = useState({
    name: '', category: '', unit: 'units', min_stock: '0', unit_cost: '0', supplier: '',
  });
  const [itemSaving, setItemSaving]     = useState(false);
  const [itemFormError, setItemFormError] = useState('');

  // Transaction modal
  const [txnItem, setTxnItem]           = useState<InventoryItem | null>(null);
  const [txnType, setTxnType]           = useState<TransactionType>('Received');
  const [txnQty, setTxnQty]             = useState('');
  const [txnRef, setTxnRef]             = useState('');
  const [txnNotes, setTxnNotes]         = useState('');
  const [txnSaving, setTxnSaving]       = useState(false);
  const [txnError, setTxnError]         = useState('');

  // History panel
  const [historyItem, setHistoryItem]   = useState<InventoryItem | null>(null);
  const [history, setHistory]           = useState<InventoryTransaction[]>([]);
  const [histLoading, setHistLoading]   = useState(false);

  const PAGE_SIZE = 12;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await inventoryApi.list({
        page, limit: PAGE_SIZE,
        low_stock: lowStockOnly || undefined,
      });
      setItems(res.data as unknown as InventoryItem[]);
      const meta = res.meta as { totalPages: number } | undefined;
      setTotalPages(meta?.totalPages ?? 1);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [page, lowStockOnly]);

  useEffect(() => { load(); }, [load]);

  const filtered = items.filter((i) =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.category.toLowerCase().includes(search.toLowerCase()),
  );

  // ── Item modal ────────────────────────────────────────────────────────────
  function openCreate() {
    setEditingItem(null);
    setItemForm({ name: '', category: '', unit: 'units', min_stock: '0', unit_cost: '0', supplier: '' });
    setItemFormError('');
    setShowItemModal(true);
  }

  function openEdit(item: InventoryItem) {
    setEditingItem(item);
    setItemForm({
      name: item.name, category: item.category, unit: item.unit,
      min_stock: String(item.min_stock), unit_cost: String(item.unit_cost),
      supplier: item.supplier ?? '',
    });
    setItemFormError('');
    setShowItemModal(true);
  }

  async function handleItemSubmit(e: React.FormEvent) {
    e.preventDefault();
    setItemSaving(true); setItemFormError('');
    try {
      const payload = {
        name: itemForm.name, category: itemForm.category || undefined,
        unit: itemForm.unit || undefined,
        min_stock: parseFloat(itemForm.min_stock),
        unit_cost: parseFloat(itemForm.unit_cost),
        supplier: itemForm.supplier || undefined,
      };
      if (editingItem) { await inventoryApi.update(editingItem.id, payload); }
      else             { await inventoryApi.create(payload); }
      setShowItemModal(false);
      load();
    } catch (err: unknown) {
      setItemFormError((err as Error).message || 'Save failed');
    } finally {
      setItemSaving(false);
    }
  }

  async function handleToggle(item: InventoryItem) {
    try { await inventoryApi.toggle(item.id); load(); }
    catch (err: unknown) { alert((err as Error).message); }
  }

  // ── Transaction modal ─────────────────────────────────────────────────────
  function openTxn(item: InventoryItem) {
    setTxnItem(item);
    setTxnType('Received');
    setTxnQty('');
    setTxnRef('');
    setTxnNotes('');
    setTxnError('');
  }

  async function handleTxnSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!txnItem) return;
    setTxnSaving(true); setTxnError('');
    try {
      await inventoryApi.addTransaction(txnItem.id, {
        transaction_type: txnType,
        quantity: parseFloat(txnQty),
        reference: txnRef || undefined,
        notes: txnNotes || undefined,
      });
      setTxnItem(null);
      load();
    } catch (err: unknown) {
      setTxnError((err as Error).message || 'Transaction failed');
    } finally {
      setTxnSaving(false);
    }
  }

  // ── History panel ─────────────────────────────────────────────────────────
  async function openHistory(item: InventoryItem) {
    setHistoryItem(item);
    setHistLoading(true);
    try {
      const res = await inventoryApi.listTransactions(item.id, { limit: 20 });
      setHistory(res.data as unknown as InventoryTransaction[]);
    } catch { setHistory([]); }
    finally { setHistLoading(false); }
  }

  if (loading && items.length === 0) return (
    <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
  );
  if (error && items.length === 0) return <ErrorMessage message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory</h1>
          <p className="text-sm text-gray-500">Non-medication supplies</p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />Add Item
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text" placeholder="Search items..." value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox" checked={lowStockOnly}
            onChange={(e) => { setLowStockOnly(e.target.checked); setPage(1); }}
            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          Low stock only
        </label>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12"><LoadingSpinner size="md" /></div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border bg-white p-4 shadow-sm ${item.is_active ? 'border-gray-200' : 'border-gray-100 opacity-60'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50">
                    <Package className="h-4 w-4 text-teal-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm leading-tight">{item.name}</p>
                    <p className="text-xs text-gray-400">{item.category}</p>
                  </div>
                </div>
                {item.low_stock && (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" title="Low stock" />
                )}
              </div>

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <p className="text-xl font-bold text-gray-900">
                    {item.current_stock.toLocaleString()}
                    <span className="ml-1 text-xs font-normal text-gray-400">{item.unit}</span>
                  </p>
                  <p className="text-xs text-gray-400">Min: {item.min_stock} · {formatCurrency(item.unit_cost)}/unit</p>
                </div>
                {item.low_stock && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Low</span>
                )}
              </div>

              <StockBar item={item} />

              {item.supplier && (
                <p className="mt-2 text-xs text-gray-400 truncate">{item.supplier}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => openTxn(item)}
                  className="flex-1 rounded-lg bg-teal-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                >
                  + Transaction
                </button>
                <button
                  onClick={() => openHistory(item)}
                  className="rounded-lg border border-gray-200 p-1.5 text-gray-500 hover:bg-gray-50"
                  title="History"
                >
                  <History className="h-3.5 w-3.5" />
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => openEdit(item)}
                      className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
                    >Edit</button>
                    <button
                      onClick={() => handleToggle(item)}
                      className={`rounded-lg border px-2 py-1.5 text-xs ${item.is_active ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-green-200 text-green-600 hover:bg-green-50'}`}
                    >
                      {item.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-gray-500">No items found.</div>
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />Prev
          </button>
          <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
          >
            Next<ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingItem ? 'Edit Item' : 'Add Item'}
              </h2>
            </div>
            <form onSubmit={handleItemSubmit} className="space-y-4 px-6 py-5">
              {itemFormError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{itemFormError}</p>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Name <span className="text-red-500">*</span></label>
                <input type="text" required value={itemForm.name}
                  onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Category</label>
                  <input type="text" value={itemForm.category}
                    onChange={(e) => setItemForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="General"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Unit</label>
                  <input type="text" value={itemForm.unit}
                    onChange={(e) => setItemForm((f) => ({ ...f, unit: e.target.value }))}
                    placeholder="units"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Min Stock</label>
                  <input type="number" min={0} value={itemForm.min_stock}
                    onChange={(e) => setItemForm((f) => ({ ...f, min_stock: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">Unit Cost</label>
                  <input type="number" min={0} step="0.01" value={itemForm.unit_cost}
                    onChange={(e) => setItemForm((f) => ({ ...f, unit_cost: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Supplier</label>
                <input type="text" value={itemForm.supplier}
                  onChange={(e) => setItemForm((f) => ({ ...f, supplier: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowItemModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >Cancel</button>
                <button type="submit" disabled={itemSaving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {itemSaving ? 'Saving...' : editingItem ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transaction Modal */}
      {txnItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">Record Transaction</h2>
              <p className="text-xs text-gray-400 mt-0.5">{txnItem.name} · Current: {txnItem.current_stock} {txnItem.unit}</p>
            </div>
            <form onSubmit={handleTxnSubmit} className="space-y-4 px-6 py-5">
              {txnError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{txnError}</p>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Type</label>
                <select value={txnType}
                  onChange={(e) => setTxnType(e.target.value as TransactionType)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  {TXN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">
                  Quantity ({txnType === 'Adjusted' ? 'new total' : 'delta'}) <span className="text-red-500">*</span>
                </label>
                <input type="number" required min={0} step="any" value={txnQty}
                  onChange={(e) => setTxnQty(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Reference</label>
                <input type="text" value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value)}
                  placeholder="PO #, requisition..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Notes</label>
                <input type="text" value={txnNotes}
                  onChange={(e) => setTxnNotes(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setTxnItem(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >Cancel</button>
                <button type="submit" disabled={txnSaving}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-sm text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {txnSaving ? 'Saving...' : 'Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Panel */}
      {historyItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setHistoryItem(null)} />
          <div className="relative h-full w-full max-w-md flex flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h3 className="font-semibold text-gray-900">Transaction History</h3>
                <p className="text-xs text-gray-400">{historyItem.name}</p>
              </div>
              <button onClick={() => setHistoryItem(null)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {histLoading ? (
                <div className="flex items-center justify-center py-12"><LoadingSpinner size="sm" /></div>
              ) : history.length === 0 ? (
                <p className="text-center text-sm text-gray-400 py-8">No transactions yet.</p>
              ) : (
                <div className="space-y-3">
                  {history.map((txn) => (
                    <div key={txn.id} className="rounded-lg border border-gray-100 p-3">
                      <div className="flex items-center justify-between">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          txn.transaction_type === 'Received'  ? 'bg-green-100 text-green-700' :
                          txn.transaction_type === 'Dispensed' ? 'bg-red-100 text-red-700' :
                          txn.transaction_type === 'Adjusted'  ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-600'
                        }`}>
                          {txn.transaction_type}
                        </span>
                        <span className="text-xs text-gray-400">{formatDateTime(txn.created_at)}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-gray-700">
                        Qty: <span className="font-semibold">{txn.quantity}</span>
                        <span className="ml-2 text-gray-400 text-xs">{txn.stock_before} → {txn.stock_after}</span>
                      </p>
                      {txn.performed_by_name && (
                        <p className="text-xs text-gray-400 mt-0.5">By: {txn.performed_by_name}</p>
                      )}
                      {txn.reference && <p className="text-xs text-gray-400">Ref: {txn.reference}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
