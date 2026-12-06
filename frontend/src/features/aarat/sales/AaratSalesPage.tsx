import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR } from '@/lib/formatters';
import { AaratSale } from '@/types/domain';
import { Pagination } from '@/components/ui/Pagination';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { AaratSaleDetailsDrawer } from './AaratSaleDetailsDrawer';

export const AaratSalesPage: React.FC = () => {
  const { id: drawerId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const openPayOnMount = Boolean((location.state as { openPay?: boolean } | null)?.openPay);
  const openPrintOnMount = Boolean((location.state as { openPrint?: boolean } | null)?.openPrint);

  const [search, setSearch] = useState('');
  const [cmdFilter, setCmdFilter] = useState('all');
  const [custFilter, setCustFilter] = useState('all');
  const [payFilter, setPayFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: sales = [] } = useQuery({
    queryKey: ['aarat-sales'],
    queryFn: () => aaratService.listSales(),
  });

  const getPayStatus = (s: AaratSale) => {
    const rem = Math.max(0, s.totalAmount - s.receivedAmount);
    if (s.receivedAmount === 0) return 'Unpaid';
    if (rem === 0) return 'Paid';
    return 'Partially Paid';
  };

  const summary = useMemo(() => {
    const active = sales.filter((s) => s.status !== 'Reversed');
    const total = active.reduce((acc, s) => acc + s.totalAmount, 0);
    const received = active.reduce((acc, s) => acc + s.receivedAmount, 0);
    const totalMann = active.reduce((acc, s) => acc + s.qtyInMann, 0);
    return {
      total,
      received,
      remaining: Math.max(0, total - received),
      totalMann,
      totalKg: Math.round(totalMann * 40),
    };
  }, [sales]);

  const commodities = useMemo(
    () => Array.from(new Set(sales.map((s) => s.commodityName))),
    [sales],
  );
  const customers = useMemo(
    () => Array.from(new Set(sales.map((s) => s.customerName))),
    [sales],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sales.filter((s) => {
      const ps = getPayStatus(s);
      const okQ =
        !q ||
        s.id.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.commodityName.toLowerCase().includes(q);
      const okC = cmdFilter === 'all' || s.commodityName === cmdFilter;
      const okCu = custFilter === 'all' || s.customerName === custFilter;
      const okP = payFilter === 'all' || ps === payFilter;
      const okS = statusFilter === 'all' || s.status === statusFilter;
      return okQ && okC && okCu && okP && okS;
    });
    if (sortBy === 'highest') return [...list].sort((a, b) => b.totalAmount - a.totalAmount);
    if (sortBy === 'remaining') {
      return [...list].sort(
        (a, b) => b.totalAmount - b.receivedAmount - (a.totalAmount - a.receivedAmount),
      );
    }
    return list;
  }, [sales, search, cmdFilter, custFilter, payFilter, statusFilter, sortBy]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const clearFilters = () => {
    setSearch('');
    setCmdFilter('all');
    setCustFilter('all');
    setPayFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <>
      {/* Page Header */}
      <section aria-label="Aarat Sales Header" className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-light-on-surface">Aarat Sales</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Manage commodity sales to customers, dispatched quantities, payments and Aarat
              receivables.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/customers-khata"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
            >
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
                aria-hidden="true"
              >
                groups
              </span>
              <span className="font-label text-label-lg">Customers Khata</span>
            </Link>

            <Link
              to="/aarat/sales/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span className="font-label text-label-lg">New Aarat Sale</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Summary Cards (4 Compact Cards) */}
      <section
        aria-label="Aarat Sales Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Aarat Sales
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(summary.total)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Posted commodity dispatches
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">local_shipping</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Amount Received
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(summary.received)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Aarat payments collected
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/50 rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Aarat Receivables
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(summary.remaining)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Due in Customer Khata (Aarat)
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Commodity Out
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatNumber(summary.totalMann, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {formatNumber(summary.totalKg)} KG sold to buyers
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">grain</span>
          </div>
        </article>
      </section>

      {/* Search and Filters */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
          <label htmlFor="sale-search" className="sr-only">
            Search sale number, customer or commodity
          </label>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            id="sale-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search AAR no., customer or commodity..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Commodity"
            value={cmdFilter}
            onChange={(e) => {
              setCmdFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="all">All Commodities</option>
            {commodities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Customer"
            value={custFilter}
            onChange={(e) => {
              setCustFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Payment Status"
            value={payFilter}
            onChange={(e) => {
              setPayFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="all">Payment Status</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Unpaid">Unpaid</option>
          </select>

          <select
            aria-label="Sale Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="all">Sale Status</option>
            <option value="Draft">Draft</option>
            <option value="Posted">Posted</option>
            <option value="Reversed">Reversed</option>
          </select>

          <select
            aria-label="Sort sales"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="newest">Newest First</option>
            <option value="highest">Highest Amount</option>
            <option value="remaining">Highest Remaining</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-light-primary hover:bg-primary-99 whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            <span className="font-label text-label-md">Clear Filters</span>
          </button>
        </div>
      </section>

      {/* Aarat Sales Table */}
      <section
        aria-label="Aarat Sales Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Commodity Sales Records
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click any sale number or row to open the Aarat Sale Detail Drawer.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Showing {paged.length ? (page - 1) * pageSize + 1 : 0}–
            {Math.min(page * pageSize, filtered.length)} of {filtered.length} Aarat sales
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Sale No.
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Date
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Customer
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Commodity
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Quantity
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Rate
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Total
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Received
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Remaining
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No Aarat sales match the current filters.
                  </td>
                </tr>
              ) : (
                paged.map((s) => {
                  const rem = Math.max(0, s.totalAmount - s.receivedAmount);
                  const ps = getPayStatus(s);
                  const kgTotal = Math.round(s.qtyInMann * 40);
                  return (
                    <tr
                      key={s.id}
                      onClick={() => navigate(`/aarat/sales/${s.id}`)}
                      className="hover:bg-light-surface-variant/70 transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-headline text-headline-sm text-light-primary hover:underline">
                            {s.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                              s.status === 'Posted'
                                ? 'bg-primary-95 text-light-on-primary-container'
                                : s.status === 'Draft'
                                  ? 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant'
                                  : 'bg-error-95 text-error-30'
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {s.date}
                      </td>
                      <td
                        className="px-4 py-3.5 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          to={`/customers-khata/${s.customerCode}`}
                          className="font-label text-label-lg text-light-on-surface hover:text-light-primary hover:underline"
                        >
                          {s.customerName}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface whitespace-nowrap">
                        {s.commodityName}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                            {formatNumber(s.qty, 2)} {s.unit}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {formatNumber(kgTotal)} KG
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatPKR(s.ratePerUnit)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                        {formatPKR(s.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-body text-body-md text-light-on-secondary-container tabular-nums whitespace-nowrap">
                        {formatPKR(s.receivedAmount)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                          rem > 0 ? 'text-tertiary-40' : 'text-light-on-secondary-container'
                        }`}
                      >
                        {formatPKR(rem)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${
                            ps === 'Paid'
                              ? 'bg-secondary-95 text-light-on-secondary-container'
                              : ps === 'Partially Paid'
                                ? 'bg-tertiary-95 text-light-on-tertiary-container'
                                : 'bg-error-95 text-error-30'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              ps === 'Paid'
                                ? 'bg-agriculture-green'
                                : ps === 'Partially Paid'
                                  ? 'bg-harvest-amber'
                                  : 'bg-error'
                            }`}
                          />
                          <span>{ps}</span>
                        </span>
                      </td>
                      <td
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          items={[
                            {
                              icon: 'visibility',
                              label: 'View Details',
                              onClick: () => navigate(`/aarat/sales/${s.id}`),
                            },
                            {
                              icon: 'print',
                              label: 'Print Receipt',
                              onClick: () =>
                                navigate(`/aarat/sales/${s.id}`, { state: { openPrint: true } }),
                            },
                            {
                              icon: 'edit',
                              label: 'Edit Aarat Sale',
                              onClick: () => navigate(`/aarat/sales/${s.id}/edit`),
                            },
                            ...(rem > 0 && s.status !== 'Reversed'
                              ? [
                                  {
                                    icon: 'payments',
                                    label: 'Receive Payment',
                                    onClick: () =>
                                      navigate(`/aarat/sales/${s.id}`, {
                                        state: { openPay: true },
                                      }),
                                  },
                                ]
                              : []),
                            {
                              icon: 'groups',
                              label: 'View Customer Khata',
                              onClick: () => navigate(`/customers-khata/${s.customerCode}`),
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
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
          itemLabel="Aarat sales"
        />
      </section>

      <AaratSaleDetailsDrawer
        saleId={drawerId ?? null}
        openPayInitially={openPayOnMount}
        openPrintInitially={openPrintOnMount}
        onClose={() => navigate('/aarat/sales')}
      />
    </>
  );
};
