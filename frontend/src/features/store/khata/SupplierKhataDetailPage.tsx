import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { khataService } from '@/services/khataService';
import { purchaseService } from '@/services/purchaseService';
import { KhataLedgerEntry, PaymentMethod } from '@/types/domain';
import { formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema, supplierPartySchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { A4SupplierKhataStatement } from '@/components/print/A4SupplierKhataStatement';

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

export const SupplierKhataDetailPage: React.FC = () => {
  const { code = 'SUP-001' } = useParams<{ code: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const openPayOnMount = Boolean((location.state as { openPay?: boolean } | null)?.openPay);

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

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
  const [editContact, setEditContact] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'Inactive'>('Active');
  const [editNotes, setEditNotes] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);

  const [payAmt, setPayAmt] = useState('');
  const [payDate, setPayDate] = useState(() => todayIsoDate());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: supplier } = useQuery({
    queryKey: ['supplier', code],
    queryFn: () => khataService.getSupplier(code),
  });

  const { data: entries = [] } = useQuery({
    queryKey: ['khata-entries', 'supplier', supplier?.code ?? code],
    queryFn: () => khataService.listLedgerEntries('supplier', supplier?.code ?? code),
    enabled: Boolean(supplier || code),
  });

  const { data: allPurchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => purchaseService.list(),
  });

  const unpaidPurchases = useMemo(() => {
    if (!supplier) return [];
    return allPurchases
      .filter((p) => {
        if (p.supplierCode !== supplier.code || p.status !== 'Posted') return false;
        return roundPKR(p.totalAmount) - roundPKR(p.paidAmount) > 0;
      })
      .map((p) => ({
        ...p,
        remaining: Math.max(0, roundPKR(p.totalAmount) - roundPKR(p.paidAmount)),
      }));
  }, [allPurchases, supplier]);

  const totalUnpaidPurchaseBills = useMemo(
    () => unpaidPurchases.reduce((s, p) => s + p.remaining, 0),
    [unpaidPurchases],
  );
  const unbilledOpening = supplier ? Math.max(0, supplier.currentBalance - totalUnpaidPurchaseBills) : 0;

  useEffect(() => {
    if (openPayOnMount && supplier) {
      setPayAmt(String(unbilledOpening));
      setPayOpen(true);
    }
  }, [openPayOnMount, supplier, unbilledOpening]);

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
      const okFrom = !f || !iso || iso >= f;
      const okTo = !t || !iso || iso <= t;
      const okType =
        ty === 'all' ||
        (ty === 'Purchase' && e.reference.startsWith('PUR')) ||
        (ty === 'Payment' && e.debit > 0) ||
        (ty === 'Adjustment' && e.description.toLowerCase().includes('adjust')) ||
        (ty === 'Reversal' && e.description.toLowerCase().includes('revers'));
      const okQ =
        !q ||
        e.reference.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q);
      return okFrom && okTo && okType && okQ;
    });
  }, [entries, refSearch, appliedFilters]);

  const pagedEntries = filteredEntries.slice((page - 1) * pageSize, page * pageSize);

  if (!supplier) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md">Supplier not found.</p>
        <Link to="/suppliers-khata" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Suppliers Khata
        </Link>
      </div>
    );
  }

  const totalPurchases = entries
    .filter((e) => e.reference.startsWith('PUR'))
    .reduce((s, e) => s + e.credit, 0);
  const totalPayments = entries.reduce((s, e) => s + e.debit, 0);
  const sumDebit = filteredEntries.reduce((s, e) => s + e.debit, 0);
  const sumCredit = filteredEntries.reduce((s, e) => s + e.credit, 0);
  const closingBalance =
    filteredEntries.length > 0
      ? filteredEntries[filteredEntries.length - 1].runningBalance
      : supplier.currentBalance;

  const parsedPayNum = Math.max(0, Number(payAmt) || 0);
  const remAfterPay = Math.max(0, unbilledOpening - parsedPayNum);

  const openEditModal = () => {
    setEditName(supplier.name);
    setEditContact(supplier.contactPerson || '');
    setEditPhone(supplier.phone);
    setEditAddress(supplier.address || '');
    setEditStatus(supplier.status);
    setEditNotes(supplier.notes || '');
    setEditErr(null);
    setMoreOpen(false);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditErr(null);
    const parsed = supplierPartySchema.safeParse({
      name: editName,
      contactPerson: editContact,
      phone: editPhone,
      address: editAddress,
      openingBalance: supplier.openingBalance,
      status: editStatus,
      notes: editNotes,
    });
    if (!parsed.success) {
      setEditErr(parsed.error.issues[0]?.message || 'Invalid supplier details');
      return;
    }
    try {
      await khataService.updateSupplier(supplier.code, {
        name: parsed.data.name,
        contactPerson: parsed.data.contactPerson,
        phone: parsed.data.phone,
        address: parsed.data.address,
        status: parsed.data.status,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      setEditOpen(false);
      showToast('Supplier profile updated successfully!', 'success');
    } catch (err) {
      setEditErr(err instanceof Error ? err.message : 'Unable to update supplier');
    }
  };

  const handleToggleStatus = async () => {
    setMoreOpen(false);
    try {
      const updated = await khataService.toggleSupplierStatus(supplier.code);
      await queryClient.invalidateQueries();
      showToast(`${updated.name} marked ${updated.status}`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update supplier status', 'error');
    }
  };

  const handleMakePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr(null);
    if (unbilledOpening <= 0) {
      setPayErr('All supplier bills must be paid directly in the Store Purchases module.');
      return;
    }
    const parsed = paymentSchema(unbilledOpening).safeParse({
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
      await khataService.makeSupplierPayment(supplier.code, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference,
      });
      await queryClient.invalidateQueries();
      setPayOpen(false);
      setPayAmt('');
      setPayRef('');
      setPayNotes('');
      showToast('Supplier opening balance settlement posted!', 'success');
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to settle opening balance');
    }
  };

  return (
    <>
      {/* Page Header & Supplier Identification */}
      <section
        aria-label="Supplier Account Header"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-md flex items-center justify-center shrink-0">
              {supplier.initials}
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  {supplier.name}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                  <span>{supplier.status}</span>
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Supplier Account Statement
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 relative no-print">
            <button
              type="button"
              onClick={() => {
                setPayAmt(String(unbilledOpening));
                setPayErr(null);
                setPayOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">payments</span>
              <span className="font-label text-label-lg">Make Payment</span>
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
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-light-surface border border-light-outline rounded-md shadow-md z-30 py-1">
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                      edit
                    </span>
                    <span>Edit Supplier</span>
                  </button>
                  <Link
                    to="/purchases"
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                      shopping_bag
                    </span>
                    <span>View Purchases</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleToggleStatus}
                    className="w-full px-4 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">block</span>
                    <span>
                      {supplier.status === 'Active' ? 'Deactivate Supplier' : 'Activate Supplier'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Supplier Identification Strip */}
        <div className="pt-4 border-t border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Supplier Code
            </span>
            <span className="font-label text-label-lg text-light-on-surface tabular-nums">
              {supplier.code}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Contact Person
            </span>
            <span className="font-label text-label-lg text-light-on-surface">
              {supplier.contactPerson || '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">Phone</span>
            <span className="font-body text-body-md text-light-on-surface tabular-nums">
              {supplier.phone}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">Address</span>
            <span className="font-body text-body-md text-light-on-surface">
              {supplier.address || '—'}
            </span>
          </div>
        </div>
        {supplier.notes && (
          <div className="pt-2 border-t border-light-outline/60 font-body text-body-sm text-light-on-surface-variant">
            <strong className="font-label text-light-on-surface">Notes:</strong> {supplier.notes}
          </div>
        )}
      </section>

      {/* Account Summary (4 Financial Cards) */}
      <section
        aria-label="Account Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Opening Balance
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(supplier.openingBalance)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Initial brought-forward balance
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Total Purchases
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(totalPurchases)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Posted supplier purchases
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Total Payments
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">payments</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(totalPayments)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Payments made to supplier
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/60 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
              Current Payable
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(supplier.currentBalance)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Amount still owed to this supplier
            </span>
          </div>
        </article>
      </section>

      {/* Ledger Filters and Controls */}
      <section
        aria-label="Ledger Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col gap-3 no-print"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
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
              <option value="Purchase">Purchases</option>
              <option value="Payment">Payments</option>
              <option value="Adjustment">Adjustments</option>
              <option value="Reversal">Reversals</option>
            </select>

            <div className="relative min-w-[200px]">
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
          </div>

          <div className="flex items-center gap-2 shrink-0">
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

        <div className="flex items-center justify-between pt-2 border-t border-light-outline">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Statement Period: {fromDate || 'All'} – {toDate || 'Present'}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Credit increases payable · Debit reduces payable
          </span>
        </div>
      </section>

      {/* Supplier Ledger Table */}
      <section
        aria-label="Supplier Ledger"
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
                  Description
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Debit
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Credit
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
                    colSpan={7}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No ledger entries match the selected filters.
                  </td>
                </tr>
              ) : (
                pagedEntries.map((e) => (
                  <tr key={e.id} className="hover:bg-light-surface-variant/60">
                    <td className="pl-6 pr-3 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {e.date}
                    </td>
                    <td className="px-3 py-3.5 font-label text-label-md text-light-primary whitespace-nowrap">
                      {e.reference}
                    </td>
                    <td className="px-3 py-3.5 font-body text-body-sm text-light-on-surface">
                      {e.description}
                    </td>
                    <td className="px-3 py-3.5 text-right font-label text-label-md text-light-on-secondary-container tabular-nums whitespace-nowrap">
                      {e.debit > 0 ? formatPKR(e.debit) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-label text-label-md text-tertiary-40 tabular-nums whitespace-nowrap">
                      {e.credit > 0 ? formatPKR(e.credit) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatPKR(e.runningBalance)}
                    </td>
                    <td className="pl-3 pr-6 py-3.5 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(e)}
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
                  colSpan={3}
                  className="pl-6 pr-3 py-3.5 font-headline text-headline-sm text-light-on-surface"
                >
                  Statement Totals
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums whitespace-nowrap">
                  {formatPKR(sumDebit)}
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-tertiary-40 tabular-nums whitespace-nowrap">
                  {formatPKR(sumCredit)}
                </td>
                <td className="px-3 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                  {formatPKR(closingBalance)}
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

      {/* Supplier Purchases & Opening Balance Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Pay Supplier — ${supplier.name}`}
        maxWidthClass="max-w-xl"
      >
        <div className="flex flex-col gap-5">
          <div className="px-4 py-3 rounded bg-primary-99 border border-light-primary/25 text-light-on-primary-container font-body text-body-sm">
            Supplier purchase payments must be recorded inside the{' '}
            <strong>Store Purchases</strong> module so each purchase invoice updates automatically.
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="font-label text-label-lg text-light-on-surface">
                Unpaid Store Purchases ({unpaidPurchases.length})
              </h3>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Total Bills Due: {formatPKR(totalUnpaidPurchaseBills)}
              </span>
            </div>
            {unpaidPurchases.length === 0 ? (
              <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm text-light-on-surface-variant">
                No unpaid Store purchases found for {supplier.name}.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-light-outline border border-light-outline rounded">
                {unpaidPurchases.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 flex items-center justify-between gap-3 bg-light-surface hover:bg-light-surface-variant/60"
                  >
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                        {p.id} · {p.itemsCount} items
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {p.date} · Total {formatPKR(p.totalAmount)} · Paid {formatPKR(p.paidAmount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                        {formatPKR(p.remaining)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPayOpen(false);
                          navigate(`/purchases/${p.id}`, { state: { openPay: true } });
                        }}
                        className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer whitespace-nowrap"
                      >
                        Pay Purchase →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {unbilledOpening > 0 ? (
            <form onSubmit={handleMakePayment} className="pt-4 border-t border-light-outline flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-label text-label-lg text-light-on-surface">
                  Settle Brought-Forward Opening Balance
                </h3>
                <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                  {formatPKR(unbilledOpening)}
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
                  <label
                    htmlFor="pay-amount"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Amount (PKR) <span className="text-error-30">*</span>
                  </label>
                  <input
                    id="pay-amount"
                    type="number"
                    min={1}
                    max={unbilledOpening}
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
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pay-ref"
                    className="block font-label text-label-lg text-light-on-surface mb-1.5"
                  >
                    Transaction Reference (Optional)
                  </label>
                  <input
                    id="pay-ref"
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="e.g. Receipt or bank ref..."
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
                    {formatPKR(unbilledOpening)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Settlement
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

      {/* Edit Supplier Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit Supplier — ${supplier.code}`}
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
                htmlFor="edit-sup-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Supplier / Company Name <span className="text-error-30">*</span>
              </label>
              <input
                id="edit-sup-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="edit-sup-contact"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Contact Person
              </label>
              <input
                id="edit-sup-contact"
                type="text"
                value={editContact}
                onChange={(e) => setEditContact(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="edit-sup-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="edit-sup-phone"
                type="tel"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="edit-sup-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Status
              </label>
              <select
                id="edit-sup-status"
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
              htmlFor="edit-sup-addr"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              City / Mandi Address <span className="text-error-30">*</span>
            </label>
            <input
              id="edit-sup-addr"
              type="text"
              required
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div>
            <label
              htmlFor="edit-sup-notes"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="edit-sup-notes"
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

      {/* Transaction Details Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Transaction Details"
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
              <span className="font-label text-label-md text-light-on-surface-variant">Date</span>
              <span className="font-body text-body-md text-light-on-surface">
                {selectedTx.date}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Description
              </span>
              <span className="font-body text-body-md text-light-on-surface">
                {selectedTx.description}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-light-outline">
              <span className="font-label text-label-md text-light-on-surface-variant">Amount</span>
              <span
                className={`font-headline text-headline-md tabular-nums ${
                  selectedTx.debit > 0 ? 'text-light-on-secondary-container' : 'text-tertiary-40'
                }`}
              >
                {selectedTx.debit > 0
                  ? formatPKR(selectedTx.debit)
                  : formatPKR(selectedTx.credit)}
              </span>
            </div>
            <div className="pt-3 flex justify-end">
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

      {/* Printable A4 Supplier Khata Statement */}
      <PrintPreviewModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Supplier Khata Statement (A4)"
        subtitle={`${supplier.name} (${supplier.code}) · ${appliedFilters.from} to ${appliedFilters.to}`}
        pageFormat="a4"
      >
        <A4SupplierKhataStatement
          supplier={supplier}
          entries={filteredEntries}
          fromDate={appliedFilters.from}
          toDate={appliedFilters.to}
          generatedBy={user?.name}
        />
      </PrintPreviewModal>
    </>
  );
};
