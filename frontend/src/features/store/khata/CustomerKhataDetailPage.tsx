import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { khataService } from '@/services/khataService';
import { salesService } from '@/services/salesService';
import { aaratService } from '@/services/aaratService';
import { KhataLedgerEntry, PaymentMethod } from '@/types/domain';
import { formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { customerPartySchema, paymentSchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { A4CustomerKhataStatement } from '@/components/print/A4CustomerKhataStatement';

const MONTH_MAP: Record<string, string> = {
  Jan: '01',
  Feb: '02',
  Mar: '03',
  Apr: '04',
  May: '05',
  Jun: '06',
  Jul: '07',
  Aug: '08',
  Sep: '09',
  Oct: '10',
  Nov: '11',
  Dec: '12',
};

function toIsoDate(d: string): string {
  const parts = d.trim().split(/\s+/);
  if (parts.length !== 3) return '';
  const m = MONTH_MAP[parts[1].slice(0, 3)];
  if (!m) return '';
  return `${parts[2]}-${m}-${parts[0].padStart(2, '0')}`;
}

export const CustomerKhataDetailPage: React.FC = () => {
  const { code = 'CUS-003' } = useParams<{ code: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const openPayOnMount = Boolean((location.state as { openPay?: boolean } | null)?.openPay);

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const [divisionScope, setDivisionScope] = useState<'all' | 'Agriculture Store' | 'Aarat Trading'>(
    'all',
  );
  const [fromDate, setFromDate] = useState('2025-01-01');
  const [toDate, setToDate] = useState(() => todayIsoDate());
  const [typeFilter, setTypeFilter] = useState('all');
  const [refSearch, setRefSearch] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({
    from: '2025-01-01',
    to: todayIsoDate(),
    type: 'all',
    ref: '',
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [payOpen, setPayOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<KhataLedgerEntry | null>(null);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddr, setEditAddr] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'Inactive'>('Active');
  const [editNotes, setEditNotes] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);

  const [payAmt, setPayAmt] = useState('');
  const [payDate, setPayDate] = useState(() => todayIsoDate());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payDivision, setPayDivision] = useState<'Agriculture Store' | 'Aarat Trading'>(
    'Agriculture Store',
  );
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: customer } = useQuery({
    queryKey: ['customer', code],
    queryFn: () => khataService.getCustomer(code),
  });

  const { data: entries = [] } = useQuery({
    queryKey: ['khata-entries', 'customer', code],
    queryFn: () => khataService.listLedgerEntries('customer', code),
  });

  const { data: allStoreSales = [] } = useQuery({
    queryKey: ['sales'],
    queryFn: () => salesService.list(),
  });

  const { data: allAaratSales = [] } = useQuery({
    queryKey: ['aarat-sales'],
    queryFn: () => aaratService.listSales(),
  });

  const unpaidStoreSales = useMemo(() => {
    if (!customer) return [];
    return allStoreSales
      .filter(
        (s) =>
          s.customerCode === customer.code &&
          s.status === 'Posted' &&
          roundPKR(s.totalAmount) - roundPKR(s.receivedAmount) > 0,
      )
      .map((s) => ({
        ...s,
        remaining: Math.max(0, roundPKR(s.totalAmount) - roundPKR(s.receivedAmount)),
      }));
  }, [allStoreSales, customer]);

  const unpaidAaratSales = useMemo(() => {
    if (!customer) return [];
    return allAaratSales
      .filter(
        (s) =>
          s.customerCode === customer.code &&
          s.status === 'Posted' &&
          roundPKR(s.totalAmount) - roundPKR(s.receivedAmount) > 0,
      )
      .map((s) => ({
        ...s,
        remaining: Math.max(0, roundPKR(s.totalAmount) - roundPKR(s.receivedAmount)),
      }));
  }, [allAaratSales, customer]);

  const totalUnpaidStoreBills = useMemo(
    () => unpaidStoreSales.reduce((s, inv) => s + inv.remaining, 0),
    [unpaidStoreSales],
  );
  const totalUnpaidAaratBills = useMemo(
    () => unpaidAaratSales.reduce((s, inv) => s + inv.remaining, 0),
    [unpaidAaratSales],
  );
  const unbilledStoreOpening = customer
    ? Math.max(0, customer.storeBalance - totalUnpaidStoreBills)
    : 0;
  const unbilledAaratOpening = customer
    ? Math.max(0, customer.aaratBalance - totalUnpaidAaratBills)
    : 0;

  useEffect(() => {
    if (openPayOnMount && customer) {
      const preferredDiv =
        customer.storeBalance > 0 || customer.aaratBalance === 0
          ? 'Agriculture Store'
          : 'Aarat Trading';
      setPayDivision(preferredDiv);
      setPayAmt(
        String(preferredDiv === 'Agriculture Store' ? unbilledStoreOpening : unbilledAaratOpening),
      );
      setPayOpen(true);
    }
  }, [openPayOnMount, customer, unbilledStoreOpening, unbilledAaratOpening]);

  useEffect(() => {
    if (!moreOpen) return;
    const onOut = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('click', onOut);
    return () => document.removeEventListener('click', onOut);
  }, [moreOpen]);

  const filteredEntries = useMemo(() => {
    const q = (refSearch || appliedFilters.ref).trim().toLowerCase();
    const f = appliedFilters.from;
    const t = appliedFilters.to;
    const ty = appliedFilters.type;
    return entries.filter((e) => {
      const iso = toIsoDate(e.date);
      const okDiv = divisionScope === 'all' || e.division === divisionScope;
      const okFrom = !f || !iso || iso >= f;
      const okTo = !t || !iso || iso <= t;
      const okType =
        ty === 'all' ||
        (ty === 'Opening' && e.reference.startsWith('OPEN')) ||
        (ty === 'Sale' && e.reference.startsWith('INV')) ||
        (ty === 'Aarat Sale' && e.reference.startsWith('AAR')) ||
        (ty === 'Payment' && e.credit > 0);
      const okQ =
        !q ||
        e.reference.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q);
      return okDiv && okFrom && okTo && okType && okQ;
    });
  }, [entries, divisionScope, refSearch, appliedFilters]);

  const pagedEntries = filteredEntries.slice((page - 1) * pageSize, page * pageSize);

  if (!customer) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md">Customer not found.</p>
        <Link to="/customers-khata" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Customers Khata
        </Link>
      </div>
    );
  }

  const totalBalance = customer.storeBalance + customer.aaratBalance;
  const totalDebits = entries.reduce((s, e) => s + e.debit, 0);
  const totalCredits = entries.reduce((s, e) => s + e.credit, 0);

  const filteredDebits = filteredEntries.reduce((s, e) => s + e.debit, 0);
  const filteredCredits = filteredEntries.reduce((s, e) => s + e.credit, 0);
  const filteredClosing =
    filteredEntries.length > 0
      ? filteredEntries[filteredEntries.length - 1].runningBalance
      : totalBalance;

  const divisionDue =
    payDivision === 'Agriculture Store' ? unbilledStoreOpening : unbilledAaratOpening;
  const parsedPayNum = Math.max(0, Number(payAmt) || 0);
  const remAfterPay = Math.max(0, divisionDue - parsedPayNum);

  const openEditModal = () => {
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditAddr(customer.address || '');
    setEditStatus(customer.status);
    setEditNotes(customer.notes || '');
    setEditErr(null);
    setMoreOpen(false);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditErr(null);
    const parsed = customerPartySchema.safeParse({
      name: editName,
      phone: editPhone,
      address: editAddr,
      openingBalance: customer.openingStoreBalance,
      openingAaratBalance: customer.openingAaratBalance ?? 0,
      status: editStatus,
      notes: editNotes,
    });
    if (!parsed.success) {
      setEditErr(parsed.error.issues[0]?.message || 'Invalid customer details');
      return;
    }
    try {
      await khataService.updateCustomer(customer.code, {
        name: parsed.data.name,
        phone: parsed.data.phone,
        address: parsed.data.address,
        status: parsed.data.status,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      setEditOpen(false);
      showToast('Customer profile updated successfully!', 'success');
    } catch (err) {
      setEditErr(err instanceof Error ? err.message : 'Unable to update customer');
    }
  };

  const handleToggleStatus = async () => {
    setMoreOpen(false);
    try {
      const updated = await khataService.toggleCustomerStatus(customer.code);
      await queryClient.invalidateQueries();
      showToast(`${updated.name} marked ${updated.status}`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update customer status', 'error');
    }
  };

  const handleReceivePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr(null);
    if (divisionDue <= 0) {
      setPayErr(`All ${payDivision} invoice balances must be received in the Sales module.`);
      return;
    }
    const parsed = paymentSchema(divisionDue).safeParse({
      amount: payAmt,
      date: payDate,
      method: payMethod,
      reference: payRef,
      notes: payNotes,
    });
    if (!parsed.success) {
      setPayErr(parsed.error.issues[0]?.message || 'Invalid payment');
      return;
    }
    try {
      await khataService.receiveCustomerPayment(customer.code, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        division: payDivision,
        reference: parsed.data.reference,
      });
      await queryClient.invalidateQueries();
      setPayOpen(false);
      setPayAmt('');
      setPayRef('');
      setPayNotes('');
      showToast(
        `Settled ${formatPKR(parsed.data.amount)} of ${customer.name}'s opening balance!`,
        'success',
      );
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to settle customer opening balance');
    }
  };

  return (
    <>
      {/* Page Header & Customer Identification */}
      <section
        aria-label="Customer Account Header"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-md flex items-center justify-center shrink-0">
              {customer.initials}
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  {customer.name}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                  <span>{customer.status}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-sm">
                    Agriculture Store
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-sm">
                    Aarat Trading
                  </span>
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Customer Khata Statement — Sales, Payments &amp; Division Receivables
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative no-print">
            <button
              type="button"
              onClick={() => {
                const preferredDiv =
                  unbilledStoreOpening > 0 || unbilledAaratOpening === 0
                    ? 'Agriculture Store'
                    : 'Aarat Trading';
                setPayDivision(preferredDiv);
                setPayAmt(
                  String(
                    preferredDiv === 'Agriculture Store'
                      ? unbilledStoreOpening
                      : unbilledAaratOpening,
                  ),
                );
                setPayErr(null);
                setPayOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">payments</span>
              <span className="font-label text-label-lg">Receive Payment</span>
            </button>

            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                print
              </span>
              <span className="font-label text-label-lg">Print Statement</span>
            </button>

            <div ref={moreRef} className="relative">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change cursor-pointer"
              >
                <span className="font-label text-label-lg">More Actions</span>
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                  expand_more
                </span>
              </button>
              {moreOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-light-surface border border-light-outline rounded-md shadow-md z-30 py-1">
                  <Link
                    to="/sales/new"
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px] text-light-secondary">
                      add_shopping_cart
                    </span>
                    <span>Create New Sale</span>
                  </Link>
                  <Link
                    to="/sales"
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                      point_of_sale
                    </span>
                    <span>View All Sales</span>
                  </Link>
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                      edit
                    </span>
                    <span>Edit Customer</span>
                  </button>
                  <div className="my-1 border-t border-light-outline" />
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">block</span>
                    <span>
                      {customer.status === 'Active' ? 'Deactivate Customer' : 'Activate Customer'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Customer Identification Strip */}
        <div className="pt-4 border-t border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Customer Code
            </span>
            <span className="font-label text-label-lg text-light-on-surface tabular-nums">
              {customer.code}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Phone Number
            </span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {customer.phone}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              City / Mandi Address
            </span>
            <span className="font-body text-body-md text-light-on-surface">
              {customer.address || '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Last Transaction
            </span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {customer.lastTx}
            </span>
          </div>
        </div>
        {customer.notes && (
          <div className="pt-2 border-t border-light-outline/60 font-body text-body-sm text-light-on-surface-variant">
            <strong className="font-label text-light-on-surface">Notes:</strong> {customer.notes}
          </div>
        )}
      </section>

      {/* Account Summary (4 Financial Cards with Division Separation) */}
      <section
        aria-label="Customer Balance Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Total Billed / Received
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">receipt_long</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(totalCredits)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Out of {formatPKR(totalDebits)} total sales
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Agriculture Store Balance
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">storefront</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(customer.storeBalance)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Seeds, fertilizers &amp; pesticides
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Aarat Trading Balance
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">agriculture</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(customer.aaratBalance)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Commodity &amp; grain trading
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/60 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
              Total Receivable
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(totalBalance)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Combined amount customer owes
            </span>
          </div>
        </article>
      </section>

      {/* Division Switcher & Ledger Filters */}
      <section
        aria-label="Ledger Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col gap-3 no-print"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div
            role="group"
            aria-label="Filter by division"
            className="inline-flex flex-wrap items-center bg-light-surface-variant border border-light-outline rounded p-1 gap-0.5 self-start"
          >
            {(['all', 'Agriculture Store', 'Aarat Trading'] as const).map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => {
                  setDivisionScope(div);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-sm font-label text-label-md whitespace-nowrap cursor-pointer ${
                  divisionScope === div
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface'
                }`}
              >
                {div === 'all' ? 'All Divisions' : div}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-from"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                From
              </label>
              <input
                id="filter-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-to"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                To
              </label>
              <input
                id="filter-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>

            <select
              aria-label="Transaction Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="all">All Transactions</option>
              <option value="Opening">Opening Balance</option>
              <option value="Sale">Store Sales</option>
              <option value="Aarat Sale">Aarat Sales</option>
              <option value="Payment">Payments Received</option>
            </select>

            <div className="relative min-w-[190px]">
              <label htmlFor="filter-ref" className="sr-only">
                Search by transaction reference
              </label>
              <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                id="filter-ref"
                type="search"
                value={refSearch}
                onChange={(e) => {
                  setRefSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reference..."
                className="w-full pl-8 pr-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setAppliedFilters({
                  from: fromDate,
                  to: toDate,
                  type: typeFilter,
                  ref: refSearch,
                });
                setPage(1);
              }}
              className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md whitespace-nowrap cursor-pointer"
            >
              Apply Filters
            </button>
            <button
              type="button"
              onClick={() => {
                setDivisionScope('all');
                setFromDate('2025-01-01');
                setToDate(todayIsoDate());
                setTypeFilter('all');
                setRefSearch('');
                setAppliedFilters({
                  from: '2025-01-01',
                  to: todayIsoDate(),
                  type: 'all',
                  ref: '',
                });
                setPage(1);
              }}
              className="px-3.5 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-variant font-label text-label-md whitespace-nowrap cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Division Scope: {divisionScope === 'all' ? 'All Divisions' : divisionScope} ·
            Statement Period: {fromDate || 'All'} – {toDate || 'Present'}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Debit (+) increases receivable · Credit (−) reduces receivable
          </span>
        </div>
      </section>

      {/* Customer Ledger Table */}
      <section
        aria-label="Customer Ledger"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-6 pr-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Date
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Reference
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Division
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Description
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Debit (+)
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Credit (−)
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Running Balance
                </th>
                <th className="pl-3 pr-6 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {pagedEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No ledger entries match the selected filters.
                  </td>
                </tr>
              ) : (
                pagedEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-light-surface-variant/60">
                    <td className="pl-6 pr-3 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {entry.date}
                    </td>
                    <td className="px-3 py-3.5 font-label text-label-md text-light-primary whitespace-nowrap">
                      {entry.reference}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          entry.division === 'Aarat Trading'
                            ? 'bg-tertiary-95 text-light-on-tertiary-container'
                            : 'bg-primary-95 text-light-on-primary-container'
                        }`}
                      >
                        {entry.division || 'Agriculture Store'}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 font-body text-body-sm text-light-on-surface">
                      {entry.description}
                    </td>
                    <td className="px-3 py-3.5 text-right font-label text-label-md text-tertiary-40 tabular-nums whitespace-nowrap">
                      {entry.debit > 0 ? formatPKR(entry.debit) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-label text-label-md text-light-on-secondary-container tabular-nums whitespace-nowrap">
                      {entry.credit > 0 ? formatPKR(entry.credit) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatPKR(entry.runningBalance)}
                    </td>
                    <td className="pl-3 pr-6 py-3.5 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(entry)}
                        className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-light-surface-variant border-t border-light-outline">
              <tr>
                <td
                  colSpan={4}
                  className="pl-6 pr-3 py-3.5 font-headline text-headline-sm text-light-on-surface"
                >
                  Statement Totals
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-tertiary-40 tabular-nums whitespace-nowrap">
                  {formatPKR(filteredDebits)}
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums whitespace-nowrap">
                  {formatPKR(filteredCredits)}
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                  {formatPKR(filteredClosing)}
                </td>
                <td className="pl-3 pr-6 py-3.5 text-right no-print">
                  <button
                    type="button"
                    onClick={() => setPrintOpen(true)}
                    className="px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99 whitespace-nowrap cursor-pointer"
                  >
                    Print Statement
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <Pagination
          totalItems={filteredEntries.length}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="entries"
        />
      </section>

      {/* Customer Sales Invoices & Opening Balance Receipt Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Receive Payment — ${customer.name}`}
        maxWidthClass="max-w-xl"
      >
        <div className="flex flex-col gap-5">
          <div className="px-4 py-3 rounded bg-primary-99 border border-light-primary/25 text-light-on-primary-container font-body text-body-sm">
            Invoice receipts must be recorded inside <strong>Store Sales</strong> or{' '}
            <strong>Aarat Sales</strong> so each invoice&apos;s paid amount stays synchronized.
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="font-label text-label-lg text-light-on-surface">
                Unpaid Sales Invoices ({unpaidStoreSales.length + unpaidAaratSales.length})
              </h3>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Total Bills Due: {formatPKR(totalUnpaidStoreBills + totalUnpaidAaratBills)}
              </span>
            </div>
            {unpaidStoreSales.length + unpaidAaratSales.length === 0 ? (
              <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm text-light-on-surface-variant">
                No unpaid Store or Aarat sale invoices found for {customer.name}.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-light-outline border border-light-outline rounded">
                {unpaidStoreSales.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3 flex items-center justify-between gap-3 bg-light-surface hover:bg-light-surface-variant/60"
                  >
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {inv.id} · Agriculture Store
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {inv.date} · Total {formatPKR(inv.totalAmount)} · Recv{' '}
                        {formatPKR(inv.receivedAmount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                        {formatPKR(inv.remaining)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPayOpen(false);
                          navigate(`/sales/${inv.id}`, { state: { openPay: true } });
                        }}
                        className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer whitespace-nowrap"
                      >
                        Receive in Sales →
                      </button>
                    </div>
                  </div>
                ))}
                {unpaidAaratSales.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3 flex items-center justify-between gap-3 bg-light-surface hover:bg-light-surface-variant/60"
                  >
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {inv.id} · Aarat Trading ({inv.commodityName})
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {inv.date} · Total {formatPKR(inv.totalAmount)} · Recv{' '}
                        {formatPKR(inv.receivedAmount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                        {formatPKR(inv.remaining)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPayOpen(false);
                          navigate(`/aarat/sales/${inv.id}`, { state: { openPay: true } });
                        }}
                        className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer whitespace-nowrap"
                      >
                        Receive in Aarat →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {unbilledStoreOpening > 0 || unbilledAaratOpening > 0 ? (
            <form onSubmit={handleReceivePayment} className="pt-4 border-t border-light-outline flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-label text-label-lg text-light-on-surface">
                  Settle Brought-Forward Opening Balance
                </h3>
                <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                  {formatPKR(divisionDue)}
                </span>
              </div>

              {payErr && (
                <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
                  {payErr}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-division"
                    className="block font-label text-label-md text-light-on-surface-variant mb-1"
                  >
                    Division Ledger <span className="text-error-30">*</span>
                  </label>
                  <select
                    id="pay-division"
                    value={payDivision}
                    onChange={(e) => {
                      const nextDiv = e.target.value as 'Agriculture Store' | 'Aarat Trading';
                      setPayDivision(nextDiv);
                      setPayAmt(
                        String(
                          nextDiv === 'Agriculture Store'
                            ? unbilledStoreOpening
                            : unbilledAaratOpening,
                        ),
                      );
                    }}
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  >
                    <option value="Agriculture Store">
                      Agriculture Store ({formatPKR(unbilledStoreOpening)})
                    </option>
                    <option value="Aarat Trading">
                      Aarat Trading ({formatPKR(unbilledAaratOpening)})
                    </option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pay-date"
                    className="block font-label text-label-md text-light-on-surface-variant mb-1"
                  >
                    Payment Date <span className="text-error-30">*</span>
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-amount"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Amount Received (PKR) <span className="text-error-30">*</span>
                  </label>
                  <input
                    id="pay-amount"
                    type="number"
                    min={1}
                    max={Math.max(1, divisionDue)}
                    value={payAmt}
                    onChange={(e) => setPayAmt(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pay-method"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Payment Method <span className="text-error-30">*</span>
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    required
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Easypaisa">Easypaisa</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-ref"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Reference (Optional)
                  </label>
                  <input
                    id="pay-ref"
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Receipt or bank ref..."
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pay-notes"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Notes (Optional)
                  </label>
                  <input
                    id="pay-notes"
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Optional receipt note..."
                    className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline grid grid-cols-3 gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Opening Remaining
                  </span>
                  <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                    {formatPKR(divisionDue)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Received Now
                  </span>
                  <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                    {formatPKR(parsedPayNum)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Opening After
                  </span>
                  <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                    {formatPKR(remAfterPay)}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPayOpen(false)}
                  className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
                >
                  Settle Opening Balance
                </button>
              </div>
            </form>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Edit Customer Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit Customer — ${customer.code}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveEdit} className="flex flex-col gap-4" noValidate>
          {editErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {editErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-cust-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Customer Name <span className="text-error-30">*</span>
              </label>
              <input
                id="edit-cust-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="edit-cust-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="edit-cust-phone"
                type="tel"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-cust-addr"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                City / Mandi Address <span className="text-error-30">*</span>
              </label>
              <input
                id="edit-cust-addr"
                type="text"
                required
                value={editAddr}
                onChange={(e) => setEditAddr(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="edit-cust-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Status
              </label>
              <select
                id="edit-cust-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label
              htmlFor="edit-cust-notes"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="edit-cust-notes"
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Ledger Entry Detail Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Ledger Entry Details"
        maxWidthClass="max-w-md"
      >
        {selectedTx && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Reference
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {selectedTx.reference}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Division
              </span>
              <span className="font-label text-label-md px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container">
                {selectedTx.division || 'Agriculture Store'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">Date</span>
              <span className="font-body text-body-md text-light-on-surface">
                {selectedTx.date}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Description
              </span>
              <span className="font-body text-body-md text-light-on-surface text-right">
                {selectedTx.description}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-light-outline">
              <span className="font-label text-label-md text-light-on-surface-variant">Amount</span>
              <span
                className={`font-headline text-headline-md tabular-nums ${
                  selectedTx.credit > 0 ? 'text-light-on-secondary-container' : 'text-tertiary-40'
                }`}
              >
                {selectedTx.debit > 0
                  ? formatPKR(selectedTx.debit)
                  : formatPKR(selectedTx.credit)}
              </span>
            </div>
            <div className="pt-3 flex items-center justify-end gap-2">
              {selectedTx.reference.startsWith('INV-') && (
                <button
                  type="button"
                  onClick={() => {
                    const ref = selectedTx.reference;
                    setSelectedTx(null);
                    navigate(`/sales/${ref}`);
                  }}
                  className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-primary font-label text-label-lg hover:bg-primary-99 cursor-pointer"
                >
                  Open Invoice
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable A4 Customer Khata Statement */}
      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Customer Khata Statement (A4)"
        subtitle={`${customer.name} (${customer.code}) · ${appliedFilters.from} to ${appliedFilters.to}`}
        pageFormat="a4"
      >
        <A4CustomerKhataStatement
          customer={customer}
          entries={filteredEntries}
          fromDate={appliedFilters.from}
          toDate={appliedFilters.to}
          generatedBy={user?.name}
        />
      </PrintPreviewModal>
    </>
  );
};
