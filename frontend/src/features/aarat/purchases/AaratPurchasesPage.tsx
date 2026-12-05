import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR } from '@/lib/formatters';
import { AaratPurchase } from '@/types/domain';
import { Pagination } from '@/components/ui/Pagination';
import { RowContextMenu } from '@/components/ui/RowContextMenu';

export const AaratPurchasesPage: React.FC = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [commodityFilter, setCommodityFilter] = useState('all');
  const [farmerFilter, setFarmerFilter] = useState('all');
  const [payFilter, setPayFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: purchases = [] } = useQuery({
    queryKey: ['aarat-purchases'],
    queryFn: () => aaratService.listPurchases(),
  });

  const getTotals = (p: AaratPurchase) => {
    const ded = p.deductions.reduce((s, d) => s + d.amount, 0);
    const net = Math.max(0, p.grossAmount - ded);
    const rem = Math.max(0, net - p.paidAmount);
    const payStatus = p.paidAmount === 0 ? 'Unpaid' : rem === 0 ? 'Paid' : 'Partially Paid';
    return { ded, net, rem, payStatus };
  };

  const summary = useMemo(() => {
    const active = purchases.filter((p) => p.status !== 'Reversed');
    let totalNet = 0;
    let totalPaid = 0;
    let totalNetMann = 0;
    active.forEach((p) => {
      const t = getTotals(p);
      totalNet += t.net;
      totalPaid += p.paidAmount;
      totalNetMann += p.netWeightKg / 40;
    });
    return {
      totalNet,
      totalPaid,
      remaining: Math.max(0, totalNet - totalPaid),
      totalNetMann,
    };
  }, [purchases]);

  const commodities = useMemo(
    () => Array.from(new Set(purchases.map((p) => p.commodityName))),
    [purchases],
  );
  const farmers = useMemo(
    () => Array.from(new Set(purchases.map((p) => p.farmerName))),
    [purchases],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = purchases.filter((p) => {
      const t = getTotals(p);
      const okQ =
        !q ||
        p.id.toLowerCase().includes(q) ||
        p.farmerName.toLowerCase().includes(q) ||
        p.commodityName.toLowerCase().includes(q);
      const okC = commodityFilter === 'all' || p.commodityName === commodityFilter;
      const okF = farmerFilter === 'all' || p.farmerName === farmerFilter;
      const okP = payFilter === 'all' || t.payStatus === payFilter;
      const okS = statusFilter === 'all' || p.status === statusFilter;
      return okQ && okC && okF && okP && okS;
    });

    if (sortBy === 'net-desc') return [...list].sort((a, b) => getTotals(b).net - getTotals(a).net);
    if (sortBy === 'rem-desc') return [...list].sort((a, b) => getTotals(b).rem - getTotals(a).rem);
    return list;
  }, [purchases, search, commodityFilter, farmerFilter, payFilter, statusFilter, sortBy]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const clearFilters = () => {
    setSearch('');
    setCommodityFilter('all');
    setFarmerFilter('all');
    setPayFilter('all');
    setStatusFilter('all');
    setSortBy('default');
    setPage(1);
  };

  const renderPayBadge = (st: string) => {
    if (st === 'Paid') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
          <span>Paid</span>
        </span>
      );
    }
    if (st === 'Partially Paid') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-md whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber" />
          <span>Partially Paid</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-error" />
        <span>Unpaid</span>
      </span>
    );
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Aarat Purchases
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Browse farmer commodity purchases, weight calculations, deductions and payable balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/aarat/farmers"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              agriculture
            </span>
            <span className="font-label text-label-lg">Farmers Khata</span>
          </Link>
          <Link
            to="/aarat/purchases/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">New Aarat Purchase</span>
          </Link>
        </div>
      </section>

      {/* Aarat Purchase Overview (4 Compact KPI Cards) */}
      <section
        aria-label="Aarat Purchase Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Net Aarat Purchases
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(summary.totalNet)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">scale</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Paid to Farmers
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(summary.totalPaid)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/50 rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Farmer Payable Due
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(summary.remaining)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Net Commodity In
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatNumber(summary.totalNetMann, 1)} Mann
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">grain</span>
          </div>
        </article>
      </section>

      {/* Search and Filters Toolbar */}
      <section
        aria-label="Aarat Purchase Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col gap-3"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
            <label htmlFor="aarat-search" className="sr-only">
              Search by purchase number, farmer, or commodity
            </label>
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              id="aarat-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ARP no., farmer, or commodity..."
              className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Commodity"
              value={commodityFilter}
              onChange={(e) => {
                setCommodityFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="all">All Commodities</option>
              {commodities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Farmer"
              value={farmerFilter}
              onChange={(e) => {
                setFarmerFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="all">All Farmers</option>
              {farmers.map((f) => (
                <option key={f} value={f}>
                  {f}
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
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="all">Payment Status</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>

            <select
              aria-label="Purchase Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="all">Purchase Status</option>
              <option value="Draft">Draft</option>
              <option value="Posted">Posted</option>
              <option value="Reversed">Reversed</option>
            </select>

            <select
              aria-label="Sort purchases"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="default">Sort: Latest</option>
              <option value="net-desc">Net Payable: High to Low</option>
              <option value="rem-desc">Remaining: High to Low</option>
            </select>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-light-primary hover:bg-primary-99 transition-colors duration-state-change whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">restart_alt</span>
              <span className="font-label text-label-md">Clear Filters</span>
            </button>
          </div>
        </div>
      </section>

      {/* Aarat Purchases Table */}
      <section
        aria-label="Aarat Purchase Records Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Farmer Purchase Records
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click any row to inspect gross/tare/net weight calculation, deductions, and farmer payments.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Showing {filtered.length} of {purchases.length} Aarat purchases
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Purchase No.
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Date
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Farmer
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Commodity
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Net Weight
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Rate
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Gross Amt
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Deductions
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Net Payable
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Remaining
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={12}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No Aarat purchases match the current filters.
                  </td>
                </tr>
              ) : (
                paged.map((p) => {
                  const t = getTotals(p);
                  const netMann = p.netWeightKg / 40;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/aarat/purchases/${p.id}`)}
                      className="hover:bg-light-surface-variant/70 transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-headline text-headline-sm text-light-primary">
                            {p.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                              p.status === 'Posted'
                                ? 'bg-primary-95 text-light-on-primary-container'
                                : p.status === 'Draft'
                                  ? 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant'
                                  : 'bg-error-95 text-error-30'
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {p.date}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {p.farmerName}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {p.village}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-label text-label-md text-light-on-surface whitespace-nowrap">
                        {p.commodityName}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                            {formatNumber(netMann, 2)} Mann
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {formatNumber(p.netWeightKg)} KG
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatPKR(p.ratePer40Kg)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-body text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                        {formatPKR(p.grossAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-body text-body-sm text-error-30 tabular-nums whitespace-nowrap">
                        − {formatPKR(t.ded)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                        {formatPKR(t.net)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                          t.rem > 0 ? 'text-tertiary-40' : 'text-light-on-secondary-container'
                        }`}
                      >
                        {formatPKR(t.rem)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">{renderPayBadge(t.payStatus)}</td>
                      <td
                        className="px-4 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          items={[
                            {
                              icon: 'visibility',
                              label: 'View Purchase Details',
                              onClick: () => navigate(`/aarat/purchases/${p.id}`),
                            },
                            {
                              icon: 'edit',
                              label: 'Edit Purchase',
                              onClick: () => navigate(`/aarat/purchases/${p.id}/edit`),
                            },
                            ...(t.rem > 0 && p.status !== 'Reversed'
                              ? [
                                  {
                                    icon: 'payments',
                                    label: 'Make Farmer Payment',
                                    onClick: () =>
                                      navigate(`/aarat/purchases/${p.id}`, {
                                        state: { openPay: true },
                                      }),
                                  },
                                ]
                              : []),
                            {
                              icon: 'agriculture',
                              label: 'View Farmer Khata',
                              onClick: () => navigate(`/aarat/farmers/${p.farmerCode}`),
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
          itemLabel="Aarat purchases"
        />
      </section>
    </>
  );
};
