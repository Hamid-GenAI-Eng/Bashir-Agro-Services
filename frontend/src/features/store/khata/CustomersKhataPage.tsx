import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { khataService } from '@/services/khataService';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { customerPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';

export const CustomersKhataPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [division, setDivision] = useState<'all' | 'store' | 'aarat'>('all');
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'outstanding' | 'zero'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddr, setNewAddr] = useState('');
  const [newOpenStore, setNewOpenStore] = useState('0');
  const [newOpenAarat, setNewOpenAarat] = useState('0');
  const [newOpenDate, setNewOpenDate] = useState(() => todayIsoDate());
  const [newNotes, setNewNotes] = useState('');
  const [newStatus, setNewStatus] = useState<'Active' | 'Inactive'>('Active');
  const [addErr, setAddErr] = useState<string | null>(null);

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => khataService.listCustomers(),
  });

  const kpis = useMemo(() => {
    const relevant = customers.filter((c) => {
      if (division === 'store') return c.storeBalance > 0 || c.aaratBalance === 0;
      if (division === 'aarat') return c.aaratBalance > 0;
      return true;
    });
    const getBal = (c: (typeof customers)[number]) =>
      division === 'store'
        ? c.storeBalance
        : division === 'aarat'
          ? c.aaratBalance
          : c.storeBalance + c.aaratBalance;

    const totalReceivables = relevant.reduce((s, c) => s + getBal(c), 0);
    const outstandingCount = relevant.filter((c) => getBal(c) > 0).length;
    const zeroCount = relevant.filter((c) => getBal(c) === 0).length;
    return {
      totalCustomers: relevant.length,
      totalReceivables,
      outstandingCount,
      zeroCount,
    };
  }, [customers, division]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const divBal =
        division === 'store'
          ? c.storeBalance
          : division === 'aarat'
            ? c.aaratBalance
            : c.storeBalance + c.aaratBalance;
      const matchesDiv =
        division === 'all' ||
        (division === 'store' ? c.storeBalance > 0 || c.aaratBalance === 0 : c.aaratBalance > 0);
      const matchesQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.code.toLowerCase().includes(q);
      const matchesBal =
        balanceFilter === 'all' ||
        (balanceFilter === 'outstanding' ? divBal > 0 : divBal === 0);
      const matchesSt = statusFilter === 'all' || c.status === statusFilter;
      const matchesDt = !dateFilter || c.isoDate === dateFilter;
      return matchesDiv && matchesQ && matchesBal && matchesSt && matchesDt;
    });
  }, [customers, division, search, balanceFilter, statusFilter, dateFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddErr(null);
    const parsed = customerPartySchema.safeParse({
      name: newName,
      phone: newPhone,
      address: newAddr,
      openingBalance: newOpenStore,
      openingAaratBalance: newOpenAarat,
      status: newStatus,
      notes: newNotes,
    });
    if (!parsed.success) {
      setAddErr(parsed.error.issues[0]?.message || 'Invalid customer details');
      return;
    }
    try {
      await khataService.addCustomer({
        name: parsed.data.name,
        phone: parsed.data.phone,
        address: parsed.data.address,
        openingBalance: parsed.data.openingBalance,
        openingAaratBalance: parsed.data.openingAaratBalance,
        ...(parsed.data.openingBalance > 0 || parsed.data.openingAaratBalance > 0
          ? { openingDate: newOpenDate }
          : {}),
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
    } catch (err) {
      setAddErr(err instanceof Error ? err.message : 'Unable to save customer');
      return;
    }
    await queryClient.invalidateQueries();
    setAddOpen(false);
    setNewName('');
    setNewPhone('');
    setNewAddr('');
    setNewOpenStore('0');
    setNewOpenAarat('0');
    setNewNotes('');
    setNewStatus('Active');
    showToast('Customer added to Khata list!', 'success');
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Customers Khata Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Customers Khata</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage customer accounts, outstanding receivables and transaction history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change cursor-pointer self-start"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span className="font-label text-label-lg">Add Customer</span>
        </button>
      </section>

      {/* Summary Cards */}
      <section
        aria-label="Customer Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Total Customers
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">groups</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {kpis.totalCustomers}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {division === 'all'
                ? 'Across all divisions'
                : division === 'store'
                  ? 'Agriculture Store customers'
                  : 'Aarat Trading customers'}
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/60 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
              Total Receivables
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(kpis.totalReceivables)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {division === 'all'
                ? 'Combined customer balances'
                : division === 'store'
                  ? 'Store receivables only'
                  : 'Aarat receivables only'}
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Customers with Outstanding
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">pending_actions</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {kpis.outstandingCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Pending receivable balance
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Customers with Zero Balance
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {kpis.zeroCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Fully settled accounts
            </span>
          </div>
        </article>
      </section>

      {/* Division Filter & Search */}
      <section
        aria-label="Division Selector and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col gap-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 border-b border-light-outline">
          <div className="flex items-center gap-2 flex-wrap" role="tablist">
            {(
              [
                { id: 'all', label: 'All Divisions' },
                { id: 'store', label: 'Agriculture Store' },
                { id: 'aarat', label: 'Aarat Trading' },
              ] as const
            ).map((tab) => {
              const active = division === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setDivision(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded font-label text-label-md whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {division === 'all'
              ? 'Showing separate Agriculture Store & Aarat Trading balances'
              : division === 'store'
                ? 'Filtered to Agriculture Store division receivables'
                : 'Filtered to Aarat Trading division receivables'}
          </span>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone, or code..."
              className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by balance"
              value={balanceFilter}
              onChange={(e) => {
                setBalanceFilter(e.target.value as 'all' | 'outstanding' | 'zero');
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="all">All Customers</option>
              <option value="outstanding">Outstanding</option>
              <option value="zero">Zero Balance</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'Active' | 'Inactive');
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by last transaction date"
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />

            <button
              type="button"
              onClick={() => {
                setSearch('');
                setBalanceFilter('all');
                setStatusFilter('all');
                setDateFilter('');
                setDivision('all');
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md whitespace-nowrap cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      {/* Customer Data Table */}
      <section
        aria-label="Customers Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-5 pr-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Customer
                </th>
                <th className="px-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Phone
                </th>
                <th className="px-2 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Agriculture Store
                </th>
                <th className="px-2 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Aarat Trading
                </th>
                <th className="px-2 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Total Balance
                </th>
                <th className="px-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Last Transaction
                </th>
                <th className="px-2 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="pl-2 pr-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No customers match your current filters.
                  </td>
                </tr>
              ) : (
                paged.map((c) => {
                  const total = c.storeBalance + c.aaratBalance;
                  return (
                    <tr
                      key={c.code}
                      onClick={() => navigate(`/customers-khata/${c.code}`)}
                      className="hover:bg-light-surface-variant/60 transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="pl-5 pr-2 py-3.5 whitespace-nowrap">
                        <Link
                          to={`/customers-khata/${c.code}`}
                          className="flex items-center gap-2.5 group"
                        >
                          <div className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container flex items-center justify-center font-headline text-headline-sm shrink-0">
                            {c.initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg text-light-on-surface group-hover:text-light-primary">
                              {c.name}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                              {c.code}
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="px-2 py-3.5 font-body text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                        {c.phone}
                      </td>
                      <td
                        className={`px-2 py-3.5 text-right font-body text-body-md tabular-nums whitespace-nowrap ${
                          c.storeBalance > 0
                            ? 'text-light-on-secondary-container font-medium'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {formatPKR(c.storeBalance)}
                      </td>
                      <td
                        className={`px-2 py-3.5 text-right font-body text-body-md tabular-nums whitespace-nowrap ${
                          c.aaratBalance > 0
                            ? 'text-tertiary-40 font-medium'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {formatPKR(c.aaratBalance)}
                      </td>
                      <td
                        className={`px-2 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                          total > 0 ? 'text-light-on-surface font-bold' : 'text-light-on-surface-variant'
                        }`}
                      >
                        {formatPKR(total)}
                      </td>
                      <td className="px-2 py-3.5 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                        {c.lastTx}
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap">
                        {c.status === 'Active' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                            <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                            <span>Active</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-label text-label-md">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td
                        className="pl-2 pr-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          ariaLabel={`More actions for ${c.name}`}
                          items={[
                            {
                              icon: 'menu_book',
                              label: 'View Khata',
                              onClick: () => navigate(`/customers-khata/${c.code}`),
                            },
                            {
                              icon: 'payments',
                              label: 'Receive Payment',
                              onClick: () =>
                                navigate(`/customers-khata/${c.code}`, { state: { openPay: true } }),
                            },
                            {
                              icon: 'point_of_sale',
                              label: 'View Sales',
                              onClick: () => navigate('/sales'),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={filtered.length}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="customers"
        />
      </section>

      {/* Add Customer Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Customer"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddCustomer} className="flex flex-col gap-4" noValidate>
          {addErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {addErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-cust-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Customer Name <span className="text-error-30">*</span>
              </label>
              <input
                id="new-cust-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Chaudhry Farms"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
            <div>
              <label
                htmlFor="new-cust-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="new-cust-phone"
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0300-0000000"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-cust-address"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                City / Mandi Address <span className="text-error-30">*</span>
              </label>
              <input
                id="new-cust-address"
                type="text"
                required
                value={newAddr}
                onChange={(e) => setNewAddr(e.target.value)}
                placeholder="e.g. Chak 42 NB, Sargodha"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
            <div>
              <label
                htmlFor="new-cust-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Account Status
              </label>
              <select
                id="new-cust-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="new-cust-open-store"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Opening Store Bal. (PKR)
              </label>
              <input
                id="new-cust-open-store"
                type="number"
                min={0}
                value={newOpenStore}
                onChange={(e) => setNewOpenStore(e.target.value)}
                className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="new-cust-open-aarat"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Opening Aarat Bal. (PKR)
              </label>
              <input
                id="new-cust-open-aarat"
                type="number"
                min={0}
                value={newOpenAarat}
                onChange={(e) => setNewOpenAarat(e.target.value)}
                className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="new-cust-open-date"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                As-Of Date
              </label>
              <input
                id="new-cust-open-date"
                type="date"
                value={newOpenDate}
                onChange={(e) => setNewOpenDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="new-cust-notes"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Notes (Optional)
            </label>
            <textarea
              id="new-cust-notes"
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Preferred division, credit limit or remarks..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
