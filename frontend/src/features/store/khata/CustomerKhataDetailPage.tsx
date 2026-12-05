import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { khataService } from '@/services/khataService';
import { KhataLedgerEntry, PaymentMethod } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { triggerBrowserPrint } from '@/lib/printUtils';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';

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
  const [printOpen, setPrintOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<KhataLedgerEntry | null>(null);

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

  useEffect(() => {
    if (openPayOnMount && customer) {
      setPayAmt(String(customer.storeBalance || customer.aaratBalance || 0));
      setPayOpen(true);
    }
  }, [openPayOnMount, customer]);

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
    payDivision === 'Agriculture Store' ? customer.storeBalance : customer.aaratBalance;
  const parsedPayNum = Math.max(0, Number(payAmt) || 0);
  const remAfterPay = Math.max(0, divisionDue - parsedPayNum);

  const handleReceivePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr(null);
    const maxForDivision = divisionDue > 0 ? divisionDue : totalBalance;
    const parsed = paymentSchema(maxForDivision > 0 ? maxForDivision : undefined).safeParse({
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
      showToast(`Received ${formatPKR(parsed.data.amount)} into Customer Khata!`, 'success');
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record customer payment');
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
                setPayAmt(String(customer.storeBalance || customer.aaratBalance || 0));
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
                    onClick={() => {
                      setMoreOpen(false);
                      showToast(`Editing profile for ${customer.name}`, 'info');
                    }}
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
                    onClick={() => {
                      setMoreOpen(false);
                      showToast(
                        customer.status === 'Active'
                          ? `${customer.name} marked Inactive`
                          : `${customer.name} marked Active`,
                        'info',
                      );
                    }}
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
            <span className="font-body text-body-md text-light-on-surface">{customer.address}</span>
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

      {/* Receive Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Receive Payment from Customer"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleReceivePayment} className="flex flex-col gap-4">
          {payErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {payErr}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pay-cust-name"
                className="block font-label text-label-md text-light-on-surface-variant mb-1"
              >
                Customer Name
              </label>
              <input
                id="pay-cust-name"
                type="text"
                value={customer.name}
                readOnly
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-lg cursor-default"
              />
            </div>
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
                onChange={(e) =>
                  setPayDivision(e.target.value as 'Agriculture Store' | 'Aarat Trading')
                }
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Agriculture Store">Agriculture Store</option>
                <option value="Aarat Trading">Aarat Trading</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pay-date"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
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
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="pay-amount"
                  className="block font-label text-label-lg text-light-on-surface"
                >
                  Amount Received (PKR) <span className="text-error-30">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPayAmt(String(divisionDue))}
                  className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  Full Division Balance
                </button>
              </div>
              <input
                id="pay-amount"
                type="number"
                min={1}
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label
                htmlFor="pay-ref"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Invoice / Receipt Ref (Optional)
              </label>
              <input
                id="pay-ref"
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. Against INV-0083..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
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

          {/* Live Calculation */}
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Division Receivable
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
                Remaining Balance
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
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              Confirm Receipt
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

      {/* Printable Statement Modal */}
      <Modal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Printable Customer Khata Statement"
        maxWidthClass="max-w-2xl"
        printable
        footer={
          <>
            <button
              type="button"
              onClick={() => setPrintOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => triggerBrowserPrint()}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              <span>Print</span>
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between border-b border-light-outline pb-4">
            <div>
              <p className="font-headline text-headline-md text-light-on-surface">
                Bashir Agro Services — Management System
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Customer Khata Statement ·{' '}
                {divisionScope === 'all' ? 'All Divisions' : divisionScope} · {fromDate} – {toDate}
              </p>
            </div>
            <div className="text-right">
              <p className="font-label text-label-lg text-light-on-surface">
                {customer.name} ({customer.code})
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {customer.phone} · {customer.address}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3 rounded bg-light-surface-variant border border-light-outline">
            <div>
              <span className="block font-label text-label-sm text-light-on-surface-variant">
                Agriculture Store Bal.
              </span>
              <span className="font-headline text-headline-sm text-light-primary tabular-nums">
                {formatPKR(customer.storeBalance)}
              </span>
            </div>
            <div>
              <span className="block font-label text-label-sm text-light-on-surface-variant">
                Aarat Trading Bal.
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(customer.aaratBalance)}
              </span>
            </div>
            <div className="text-right">
              <span className="block font-label text-label-sm text-light-on-surface-variant">
                Total Closing Balance
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(totalBalance)}
              </span>
            </div>
          </div>

          <div className="border border-light-outline rounded overflow-hidden">
            <table className="w-full text-left border-collapse text-body-sm">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Date
                  </th>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Ref
                  </th>
                  <th className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant">
                    Division
                  </th>
                  <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                    Debit
                  </th>
                  <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                    Credit
                  </th>
                  <th className="px-3 py-2 text-right font-label text-label-sm text-light-on-surface-variant">
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {filteredEntries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-3 py-2">{e.date}</td>
                    <td className="px-3 py-2 font-medium">{e.reference}</td>
                    <td className="px-3 py-2">{e.division || 'Agriculture Store'}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {e.debit ? formatPKR(e.debit) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {e.credit ? formatPKR(e.credit) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatPKR(e.runningBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </>
  );
};
