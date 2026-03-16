import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, CreditCard, FileText, TrendingUp, AlertCircle, Receipt, Download, Printer } from 'lucide-react';
import { billingApi } from '../../api/billing';
import { admissionsApi } from '../../api/admissions';
import { useAppSelector } from '../../store/hooks';
import type { BillingInvoice, Admission, AppointmentBill } from '../../types';
import { PageLoader } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { paymentStatusBadge } from '../../components/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { exportToCsv } from '../../utils/exportCsv';

interface CreateInvoiceForm {
  admission_id: number;
  total_amount: number;
  discount: number;
  tax: number;
  notes: string;
}
interface RecordPaymentForm {
  amount_paid: number;
  payment_method: string;
  insurance_claim_id: string;
}
interface ApptBillPaymentForm {
  amount_paid: number;
  payment_method: string;
  notes: string;
}

const FILTER_TABS: { label: string; value: string }[] = [
  { label: 'All', value: '' },
  { label: 'Unpaid', value: 'Unpaid' },
  { label: 'Partial', value: 'Partial' },
  { label: 'Paid', value: 'Paid' },
  { label: 'Waived', value: 'Waived' },
];
const APPT_FILTER_TABS: { label: string; value: string }[] = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Partial', value: 'Partial' },
  { label: 'Paid', value: 'Paid' },
  { label: 'Waived', value: 'Waived' },
];
const PAYMENT_METHODS = ['HMO', 'Salary Deduction', 'Card', 'Transfer'] as const;
const TABLE_HEADERS = ['Invoice #', 'Patient', 'Admission ID', 'Total', 'Discount', 'Paid', 'Balance', 'Status', 'Date', 'Actions'];
const INPUT_CLASS = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500';
const LABEL_CLASS = 'mb-1 block text-sm font-medium text-gray-700';

function apptBillStatusBadge(st: string) {
  const cfg: Record<string, string> = {
    'Pending': 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    'Paid':    'bg-green-50 text-green-700 border border-green-200',
    'Waived':  'bg-gray-100 text-gray-600 border border-gray-200',
    'Partial': 'bg-blue-50 text-blue-700 border border-blue-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg[st] ?? 'bg-gray-100 text-gray-600'}`}>
      {st}
    </span>
  );
}

function BillingList() {
  const { user } = useAppSelector((s) => s.auth);

  // ── Main tab ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'admissions' | 'appointments'>('admissions');

  // ── Admission Invoices state ───────────────────────────────────────────────
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ pageCount: 0, unpaidCount: 0, partialCount: 0, totalCollected: 0 });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeAdmissions, setActiveAdmissions] = useState<Admission[]>([]);
  const [admissionsLoading, setAdmissionsLoading] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [createError, setCreateError] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoice | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  // ── Appointment Bills state ────────────────────────────────────────────────
  const [apptBills, setApptBills]             = useState<AppointmentBill[]>([]);
  const [apptPage, setApptPage]               = useState(1);
  const [apptTotalPages, setApptTotalPages]   = useState(1);
  const [apptStatusFilter, setApptStatusFilter] = useState('');
  const [apptLoading, setApptLoading]         = useState(false);
  const [apptError, setApptError]             = useState('');
  const [apptStats, setApptStats]             = useState({ total: 0, pending: 0, collected: 0 });
  const [selectedApptBill, setSelectedApptBill] = useState<AppointmentBill | null>(null);
  const [showApptPaymentModal, setShowApptPaymentModal] = useState(false);
  const [apptPaymentSaving, setApptPaymentSaving]       = useState(false);
  const [apptPaymentError, setApptPaymentError]         = useState('');

  const createForm     = useForm<CreateInvoiceForm>({ defaultValues: { discount: 0, tax: 0, notes: '' } });
  const paymentForm    = useForm<RecordPaymentForm>({ defaultValues: { insurance_claim_id: '' } });
  const apptPayForm    = useForm<ApptBillPaymentForm>({ defaultValues: { notes: '' } });
  const watchPayMethod     = paymentForm.watch('payment_method');
  const watchApptPayMethod = apptPayForm.watch('payment_method');

  // ── Load admission invoices ────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      setLoading(true); setError('');
      const res = await billingApi.list({
        page, limit: 15,
        payment_status: statusFilter || undefined,
        location_id: user?.location_id ?? undefined,
      });
      setInvoices(res.data);
      setTotalPages(res.pagination.totalPages);
      const data = res.data;
      setStats({
        pageCount: data.length,
        unpaidCount: data.filter((i) => i.payment_status === 'Unpaid').length,
        partialCount: data.filter((i) => i.payment_status === 'Partial').length,
        totalCollected: data.reduce((sum, i) => sum + i.amount_paid, 0),
      });
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load invoices');
    } finally { setLoading(false); }
  }, [page, statusFilter, user?.location_id]);

  useEffect(() => { load(); }, [load]);

  // ── Load appointment bills ─────────────────────────────────────────────────
  const loadApptBills = useCallback(async () => {
    try {
      setApptLoading(true); setApptError('');
      const res = await billingApi.listAppointmentBills({
        page: apptPage, limit: 15,
        status: apptStatusFilter || undefined,
      });
      setApptBills(res.data);
      setApptTotalPages(res.pagination.totalPages);
      const data = res.data;
      setApptStats({
        total:     data.length,
        pending:   data.filter((b) => b.payment_status === 'Pending' || b.payment_status === 'Partial').length,
        collected: data.reduce((s, b) => s + b.amount_paid, 0),
      });
    } catch (err: unknown) {
      setApptError((err as Error).message || 'Failed to load appointment bills');
    } finally { setApptLoading(false); }
  }, [apptPage, apptStatusFilter]);

  useEffect(() => {
    if (activeTab === 'appointments') loadApptBills();
  }, [activeTab, loadApptBills]);

  // ── Admission invoice handlers ─────────────────────────────────────────────
  const loadActiveAdmissions = useCallback(async () => {
    try {
      setAdmissionsLoading(true);
      const res = await admissionsApi.list({ status: 'Admitted', limit: 50, location_id: user?.location_id ?? undefined });
      setActiveAdmissions(res.data);
    } catch { /* silent */ } finally { setAdmissionsLoading(false); }
  }, [user?.location_id]);

  const handleOpenCreateModal = () => {
    createForm.reset({ discount: 0, tax: 0, notes: '' });
    setCreateError(''); setShowCreateModal(true); loadActiveAdmissions();
  };
  const handleCloseCreateModal = () => { setShowCreateModal(false); createForm.reset(); };

  const onCreateSubmit = async (data: CreateInvoiceForm) => {
    try {
      setCreateSaving(true); setCreateError('');
      await billingApi.create({
        admission_id: Number(data.admission_id),
        total_amount: Number(data.total_amount),
        discount: Number(data.discount) || 0,
        tax: Number(data.tax) || 0,
        notes: data.notes || undefined,
      });
      handleCloseCreateModal(); setPage(1); load();
    } catch (err: unknown) {
      setCreateError((err as Error).message || 'Failed to create invoice');
    } finally { setCreateSaving(false); }
  };

  const handleOpenPaymentModal = (invoice: BillingInvoice) => {
    setSelectedInvoice(invoice);
    paymentForm.reset({ payment_method: '', insurance_claim_id: '' });
    setPaymentError(''); setShowPaymentModal(true);
  };
  const handleClosePaymentModal = () => {
    setShowPaymentModal(false); setSelectedInvoice(null); paymentForm.reset();
  };

  const onPaymentSubmit = async (data: RecordPaymentForm) => {
    if (!selectedInvoice) return;
    try {
      setPaymentSaving(true); setPaymentError('');
      await billingApi.recordPayment(selectedInvoice.id, {
        amount_paid: Number(data.amount_paid),
        payment_method: data.payment_method,
        insurance_claim_id: data.insurance_claim_id || undefined,
      });
      handleClosePaymentModal(); load();
    } catch (err: unknown) {
      setPaymentError((err as Error).message || 'Failed to record payment');
    } finally { setPaymentSaving(false); }
  };

  // ── Appointment bill payment handlers ──────────────────────────────────────
  const handleOpenApptPayment = (bill: AppointmentBill) => {
    setSelectedApptBill(bill);
    apptPayForm.reset({ payment_method: '', notes: '' });
    setApptPaymentError('');
    setShowApptPaymentModal(true);
  };
  const handleCloseApptPayment = () => {
    setShowApptPaymentModal(false);
    setSelectedApptBill(null);
    apptPayForm.reset();
  };

  const onApptPaySubmit = async (data: ApptBillPaymentForm) => {
    if (!selectedApptBill) return;
    try {
      setApptPaymentSaving(true); setApptPaymentError('');
      await billingApi.recordAppointmentBillPayment(selectedApptBill.id, {
        amount_paid:    Number(data.amount_paid),
        payment_method: data.payment_method,
        notes:          data.notes || undefined,
      });
      handleCloseApptPayment();
      loadApptBills();
    } catch (err: unknown) {
      setApptPaymentError((err as Error).message || 'Failed to record payment');
    } finally { setApptPaymentSaving(false); }
  };

  const handleFilterChange = (value: string) => { setStatusFilter(value); setPage(1); };
  const handleApptFilterChange = (value: string) => { setApptStatusFilter(value); setApptPage(1); };

  return (
    <div className='space-y-6'>

      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-2xl font-bold text-gray-900'>Billing</h1>
          <p className='mt-1 text-sm text-gray-500'>Manage patient invoices and payments</p>
        </div>
        <div className='flex items-center gap-2'>
          {(user?.role === 'Audit' || user?.role === 'SuperAdmin') && (
            <>
              <button
                onClick={() => {
                  if (activeTab === 'admissions') {
                    exportToCsv('admission_invoices', ['Invoice #', 'Patient', 'Total', 'Paid', 'Balance', 'Status', 'Method', 'Date'],
                      invoices.map((inv) => [inv.invoice_number, `${inv.patient_first_name ?? ''} ${inv.patient_last_name ?? ''}`.trim(),
                        inv.total_amount, inv.amount_paid, inv.total_amount - inv.amount_paid, inv.payment_status, inv.payment_method ?? '', formatDate(inv.created_at)]));
                  } else {
                    exportToCsv('appointment_bills', ['Bill #', 'Appointment', 'Patient', 'Type', 'Total', 'Paid', 'Status', 'Date'],
                      apptBills.map((b) => [b.bill_number, b.appointment_id, `${b.patient_first_name ?? ''} ${b.patient_last_name ?? ''}`.trim(),
                        b.bill_type, b.total_amount, b.amount_paid, b.payment_status, formatDate(b.created_at)]));
                  }
                }}
                className='flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors'
              >
                <Download className='h-4 w-4' />
                Export CSV
              </button>
              <button
                onClick={() => window.print()}
                className='flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors'
              >
                <Printer className='h-4 w-4' />
                Print / PDF
              </button>
            </>
          )}
          {activeTab === 'admissions' && user?.role !== 'Audit' && (
            <button onClick={handleOpenCreateModal} className='flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors'>
              <Plus className='h-4 w-4' />
              Create Invoice
            </button>
          )}
        </div>
      </div>

      {/* ── Main tabs ── */}
      <div className='flex gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1 w-fit'>
        <button
          onClick={() => setActiveTab('admissions')}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'admissions'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <FileText className='h-4 w-4' />
          Admission Invoices
        </button>
        <button
          onClick={() => setActiveTab('appointments')}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'appointments'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <Receipt className='h-4 w-4' />
          Appointment Bills
        </button>
      </div>

      {/* ══════════════════════ ADMISSION INVOICES TAB ══════════════════════ */}
      {activeTab === 'admissions' && (
        <>
          <div className='grid grid-cols-2 gap-4 sm:grid-cols-4'>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-blue-50 p-2'><FileText className='h-5 w-5 text-blue-600' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Invoices</p>
                  <p className='text-xl font-bold text-gray-900'>{stats.pageCount}</p></div>
              </div>
            </div>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-red-50 p-2'><AlertCircle className='h-5 w-5 text-red-500' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Unpaid</p>
                  <p className='text-xl font-bold text-gray-900'>{stats.unpaidCount}</p></div>
              </div>
            </div>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-yellow-50 p-2'><CreditCard className='h-5 w-5 text-yellow-500' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Partial</p>
                  <p className='text-xl font-bold text-gray-900'>{stats.partialCount}</p></div>
              </div>
            </div>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-green-50 p-2'><TrendingUp className='h-5 w-5 text-green-600' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Collected</p>
                  <p className='text-lg font-bold text-gray-900 leading-tight'>{formatCurrency(stats.totalCollected)}</p></div>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap gap-2'>
            {FILTER_TABS.map(({ label, value }) => (
              <button
                key={value}
                onClick={() => handleFilterChange(value)}
                className={'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ' + (statusFilter === value ? 'bg-blue-600 text-white' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50')}
              >
                {label}
              </button>
            ))}
          </div>

          <div className='overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm'>
            {loading ? (
              <PageLoader />
            ) : error ? (
              <ErrorMessage message={error} onRetry={load} />
            ) : invoices.length === 0 ? (
              <div className='py-16 text-center'>
                <FileText className='mx-auto mb-3 h-10 w-10 text-gray-300' />
                <p className='text-sm text-gray-500'>No invoices found.</p>
              </div>
            ) : (
              <>
                <div className='overflow-x-auto'>
                  <table className='min-w-full divide-y divide-gray-200'>
                    <thead className='bg-gray-50'>
                      <tr>
                        {TABLE_HEADERS.map((h) => (
                          <th key={h} className='px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500'>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className='divide-y divide-gray-200 bg-white'>
                      {invoices.map((inv) => (
                        <tr key={inv.id} className='hover:bg-gray-50 transition-colors'>
                          <td className='whitespace-nowrap px-4 py-3'>
                            <span className='font-mono text-sm font-medium text-blue-600'>{inv.invoice_number}</span>
                          </td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-900'>{inv.patient_name ?? '—'}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-600'>#{inv.admission_id}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900'>{formatCurrency(inv.total_amount)}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-600'>{inv.discount > 0 ? formatCurrency(inv.discount) : '—'}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-900'>{formatCurrency(inv.amount_paid)}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm font-semibold'>
                            <span className={inv.balance > 0 ? 'text-red-600' : 'text-gray-500'}>{formatCurrency(inv.balance)}</span>
                          </td>
                          <td className='whitespace-nowrap px-4 py-3'>{paymentStatusBadge(inv.payment_status)}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-500'>{formatDate(inv.created_at)}</td>
                          <td className='whitespace-nowrap px-4 py-3'>
                            {(inv.payment_status === 'Unpaid' || inv.payment_status === 'Partial') && (
                              <button
                                onClick={() => handleOpenPaymentModal(inv)}
                                className='flex items-center gap-1.5 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100 transition-colors'
                              >
                                <CreditCard className='h-3.5 w-3.5' />
                                Record Payment
                              </button>
                            )}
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
        </>
      )}

      {/* ══════════════════════ APPOINTMENT BILLS TAB ══════════════════════ */}
      {activeTab === 'appointments' && (
        <>
          <div className='grid grid-cols-2 gap-4 sm:grid-cols-3'>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-blue-50 p-2'><Receipt className='h-5 w-5 text-blue-600' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Bills</p>
                  <p className='text-xl font-bold text-gray-900'>{apptStats.total}</p></div>
              </div>
            </div>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-yellow-50 p-2'><AlertCircle className='h-5 w-5 text-yellow-500' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Outstanding</p>
                  <p className='text-xl font-bold text-gray-900'>{apptStats.pending}</p></div>
              </div>
            </div>
            <div className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex items-center gap-3'>
                <div className='rounded-lg bg-green-50 p-2'><TrendingUp className='h-5 w-5 text-green-600' /></div>
                <div><p className='text-xs text-gray-500 uppercase tracking-wide'>Collected</p>
                  <p className='text-lg font-bold text-gray-900 leading-tight'>{formatCurrency(apptStats.collected)}</p></div>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap gap-2'>
            {APPT_FILTER_TABS.map(({ label, value }) => (
              <button
                key={value}
                onClick={() => handleApptFilterChange(value)}
                className={'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ' + (apptStatusFilter === value ? 'bg-blue-600 text-white' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50')}
              >
                {label}
              </button>
            ))}
          </div>

          <div className='overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm'>
            {apptLoading ? (
              <PageLoader />
            ) : apptError ? (
              <ErrorMessage message={apptError} onRetry={loadApptBills} />
            ) : apptBills.length === 0 ? (
              <div className='py-16 text-center'>
                <Receipt className='mx-auto mb-3 h-10 w-10 text-gray-300' />
                <p className='text-sm text-gray-500'>No appointment bills found.</p>
              </div>
            ) : (
              <>
                <div className='overflow-x-auto'>
                  <table className='min-w-full divide-y divide-gray-200'>
                    <thead className='bg-gray-50'>
                      <tr>
                        {['Bill #', 'Patient', 'Appt Date', 'Description', 'Type', 'Total', 'Paid', 'Status', 'Actions'].map((h) => (
                          <th key={h} className='px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500'>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className='divide-y divide-gray-200 bg-white'>
                      {apptBills.map((b) => (
                        <tr key={b.id} className='hover:bg-gray-50 transition-colors'>
                          <td className='whitespace-nowrap px-4 py-3'>
                            <span className='font-mono text-sm font-medium text-blue-600'>{b.bill_number}</span>
                          </td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-900'>{b.patient_name ?? '—'}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-500'>
                            {b.appointment_date ? formatDate(b.appointment_date) : '—'}
                          </td>
                          <td className='px-4 py-3 text-sm text-gray-800 max-w-xs truncate'>{b.description}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-xs text-gray-500'>{b.bill_type}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900'>{formatCurrency(b.total_amount)}</td>
                          <td className='whitespace-nowrap px-4 py-3 text-sm text-gray-900'>{formatCurrency(b.amount_paid)}</td>
                          <td className='whitespace-nowrap px-4 py-3'>{apptBillStatusBadge(b.payment_status)}</td>
                          <td className='whitespace-nowrap px-4 py-3'>
                            {(b.payment_status === 'Pending' || b.payment_status === 'Partial') && (
                              <button
                                onClick={() => handleOpenApptPayment(b)}
                                className='flex items-center gap-1.5 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100 transition-colors'
                              >
                                <CreditCard className='h-3.5 w-3.5' />
                                Record Payment
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={apptPage} totalPages={apptTotalPages} onPageChange={setApptPage} />
              </>
            )}
          </div>
        </>
      )}

      {/* ── Create Invoice Modal ── */}
      <Modal isOpen={showCreateModal} onClose={handleCloseCreateModal} title='Create Invoice'>
        {createError && (
          <div className='mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700'>{createError}</div>
        )}
        <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className='space-y-4'>
          <div>
            <label className={LABEL_CLASS}>Admission *</label>
            <select
              className={INPUT_CLASS}
              disabled={admissionsLoading}
              {...createForm.register('admission_id', { required: 'Please select an admission' })}
            >
              <option value=''>{admissionsLoading ? 'Loading active admissions…' : 'Select active admission'}</option>
              {activeAdmissions.map((a) => (
                <option key={a.id} value={a.id}>
                  {'#' + a.id + ' — ' + (a.patient_name ?? ('Patient #' + a.patient_id)) + (a.ward ? ' (' + a.ward + ')' : '')}
                </option>
              ))}
            </select>
            {createForm.formState.errors.admission_id && (
              <p className='mt-1 text-xs text-red-600'>{createForm.formState.errors.admission_id.message}</p>
            )}
          </div>
          <div>
            <label className={LABEL_CLASS}>Total Amount (NGN) *</label>
            <input type='number' step='0.01' min='0' placeholder='0.00' className={INPUT_CLASS}
              {...createForm.register('total_amount', { required: 'Total amount is required', min: { value: 0, message: 'Must be 0 or greater' }, valueAsNumber: true })}
            />
            {createForm.formState.errors.total_amount && (
              <p className='mt-1 text-xs text-red-600'>{createForm.formState.errors.total_amount.message}</p>
            )}
          </div>
          <div className='grid grid-cols-2 gap-4'>
            <div>
              <label className={LABEL_CLASS}>Discount (NGN)</label>
              <input type='number' step='0.01' min='0' placeholder='0.00' className={INPUT_CLASS}
                {...createForm.register('discount', { min: { value: 0, message: 'Minimum is 0' }, valueAsNumber: true })}
              />
              {createForm.formState.errors.discount && (
                <p className='mt-1 text-xs text-red-600'>{createForm.formState.errors.discount.message}</p>
              )}
            </div>
            <div>
              <label className={LABEL_CLASS}>Tax (NGN)</label>
              <input type='number' step='0.01' min='0' placeholder='0.00' className={INPUT_CLASS}
                {...createForm.register('tax', { min: { value: 0, message: 'Minimum is 0' }, valueAsNumber: true })}
              />
              {createForm.formState.errors.tax && (
                <p className='mt-1 text-xs text-red-600'>{createForm.formState.errors.tax.message}</p>
              )}
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Notes</label>
            <textarea rows={3} placeholder='Optional notes or itemisation...' className={INPUT_CLASS + ' resize-none'}
              {...createForm.register('notes')}
            />
          </div>
          <div className='flex justify-end gap-3 pt-2'>
            <button type='button' onClick={handleCloseCreateModal} className='rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors'>Cancel</button>
            <button type='submit' disabled={createSaving} className='rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors'>
              {createSaving ? 'Creating…' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Record Admission Invoice Payment Modal ── */}
      <Modal isOpen={showPaymentModal} onClose={handleClosePaymentModal} title='Record Payment'>
        {selectedInvoice && (
          <>
            <div className='mb-5 rounded-lg border border-gray-200 bg-gray-50 p-4'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-0.5'>
                  <p className='text-xs font-medium uppercase tracking-wide text-gray-500'>Invoice</p>
                  <p className='font-mono text-sm font-semibold text-blue-600'>{selectedInvoice.invoice_number}</p>
                  <p className='text-sm text-gray-600'>{selectedInvoice.patient_name ?? '—'}</p>
                </div>
                <div className='text-right space-y-0.5'>
                  <p className='text-xs font-medium uppercase tracking-wide text-gray-500'>Outstanding Balance</p>
                  <p className='text-2xl font-bold text-red-600'>{formatCurrency(selectedInvoice.balance)}</p>
                </div>
              </div>
              <div className='mt-3 grid grid-cols-3 gap-2 border-t border-gray-200 pt-3'>
                <div className='text-center'>
                  <p className='text-xs text-gray-500'>Invoice Total</p>
                  <p className='text-sm font-medium text-gray-800'>{formatCurrency(selectedInvoice.total_amount)}</p>
                </div>
                <div className='text-center border-x border-gray-200'>
                  <p className='text-xs text-gray-500'>Already Paid</p>
                  <p className='text-sm font-medium text-green-700'>{formatCurrency(selectedInvoice.amount_paid)}</p>
                </div>
                <div className='text-center'>
                  <p className='text-xs text-gray-500'>Discount</p>
                  <p className='text-sm font-medium text-gray-800'>{selectedInvoice.discount > 0 ? formatCurrency(selectedInvoice.discount) : '—'}</p>
                </div>
              </div>
            </div>
            {paymentError && (
              <div className='mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700'>{paymentError}</div>
            )}
            <form onSubmit={paymentForm.handleSubmit(onPaymentSubmit)} className='space-y-4'>
              <div>
                <label className={LABEL_CLASS}>Amount (NGN) *</label>
                <input type='number' step='0.01' min='0.01' max={selectedInvoice.balance} placeholder='0.00' className={INPUT_CLASS}
                  {...paymentForm.register('amount_paid', {
                    required: 'Amount is required',
                    min: { value: 0.01, message: 'Amount must be greater than 0' },
                    max: { value: selectedInvoice.balance, message: 'Cannot exceed outstanding balance' },
                    valueAsNumber: true,
                  })}
                />
                {paymentForm.formState.errors.amount_paid && (
                  <p className='mt-1 text-xs text-red-600'>{paymentForm.formState.errors.amount_paid.message}</p>
                )}
              </div>
              <div>
                <label className={LABEL_CLASS}>Payment Method *</label>
                <select className={INPUT_CLASS}
                  {...paymentForm.register('payment_method', { required: 'Please select a payment method' })}
                >
                  <option value=''>Select payment method</option>
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
                {paymentForm.formState.errors.payment_method && (
                  <p className='mt-1 text-xs text-red-600'>{paymentForm.formState.errors.payment_method.message}</p>
                )}
              </div>
              {watchPayMethod === 'HMO' && (
                <div>
                  <label className={LABEL_CLASS}>HMO / Insurance Claim ID</label>
                  <input type='text' placeholder='e.g. CLM-2024-00123' className={INPUT_CLASS}
                    {...paymentForm.register('insurance_claim_id')}
                  />
                </div>
              )}
              {(watchPayMethod === 'HMO' || watchPayMethod === 'Salary Deduction') && (
                <div className='rounded-lg bg-blue-50 px-3 py-2.5 text-xs text-blue-700'>
                  This payment will be sent to <strong>HR for approval</strong> before it is cleared. The invoice will remain pending until HR approves.
                </div>
              )}
              <div className='flex justify-end gap-3 pt-2'>
                <button type='button' onClick={handleClosePaymentModal} className='rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors'>Cancel</button>
                <button type='submit' disabled={paymentSaving} className='rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60 transition-colors'>
                  {paymentSaving ? 'Recording…' : 'Record Payment'}
                </button>
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* ── Record Appointment Bill Payment Modal ── */}
      <Modal isOpen={showApptPaymentModal} onClose={handleCloseApptPayment} title='Record Payment'>
        {selectedApptBill && (
          <>
            <div className='mb-5 rounded-lg border border-gray-200 bg-gray-50 p-4'>
              <div className='flex items-start justify-between gap-4'>
                <div className='space-y-0.5'>
                  <p className='text-xs font-medium uppercase tracking-wide text-gray-500'>Bill</p>
                  <p className='font-mono text-sm font-semibold text-blue-600'>{selectedApptBill.bill_number}</p>
                  <p className='text-sm text-gray-700'>{selectedApptBill.description}</p>
                  <p className='text-sm text-gray-500'>{selectedApptBill.patient_name ?? '—'}</p>
                </div>
                <div className='text-right space-y-0.5'>
                  <p className='text-xs font-medium uppercase tracking-wide text-gray-500'>Balance</p>
                  <p className='text-2xl font-bold text-red-600'>
                    {formatCurrency(selectedApptBill.total_amount - selectedApptBill.amount_paid)}
                  </p>
                </div>
              </div>
            </div>
            {apptPaymentError && (
              <div className='mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700'>{apptPaymentError}</div>
            )}
            <form onSubmit={apptPayForm.handleSubmit(onApptPaySubmit)} className='space-y-4'>
              <div>
                <label className={LABEL_CLASS}>Amount (NGN) *</label>
                <input
                  type='number' step='0.01' min='0.01'
                  max={selectedApptBill.total_amount - selectedApptBill.amount_paid}
                  placeholder='0.00' className={INPUT_CLASS}
                  {...apptPayForm.register('amount_paid', {
                    required: 'Amount is required',
                    min: { value: 0.01, message: 'Amount must be greater than 0' },
                    valueAsNumber: true,
                  })}
                />
                {apptPayForm.formState.errors.amount_paid && (
                  <p className='mt-1 text-xs text-red-600'>{apptPayForm.formState.errors.amount_paid.message}</p>
                )}
              </div>
              <div>
                <label className={LABEL_CLASS}>Payment Method *</label>
                <select className={INPUT_CLASS}
                  {...apptPayForm.register('payment_method', { required: 'Please select a payment method' })}
                >
                  <option value=''>Select payment method</option>
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
                {apptPayForm.formState.errors.payment_method && (
                  <p className='mt-1 text-xs text-red-600'>{apptPayForm.formState.errors.payment_method.message}</p>
                )}
              </div>
              {(watchApptPayMethod === 'HMO' || watchApptPayMethod === 'Salary Deduction') && (
                <div className='rounded-lg bg-blue-50 px-3 py-2.5 text-xs text-blue-700'>
                  This payment will be sent to <strong>HR for approval</strong> before it is cleared. The bill will remain pending until HR approves.
                </div>
              )}
              <div>
                <label className={LABEL_CLASS}>Notes (optional)</label>
                <input type='text' placeholder='Payment notes…' className={INPUT_CLASS}
                  {...apptPayForm.register('notes')}
                />
              </div>
              <div className='flex justify-end gap-3 pt-2'>
                <button type='button' onClick={handleCloseApptPayment} className='rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors'>Cancel</button>
                <button type='submit' disabled={apptPaymentSaving} className='rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60 transition-colors'>
                  {apptPaymentSaving ? 'Recording…' : 'Record Payment'}
                </button>
              </div>
            </form>
          </>
        )}
      </Modal>
    </div>
  );
}
export default BillingList;
