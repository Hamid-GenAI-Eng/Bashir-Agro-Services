import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { purchaseService } from '@/services/purchaseService';
import { formatPKR } from '@/lib/formatters';
import { PurchaseRecord } from '@/types/domain';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';

export const PurchasesListPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState('month');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: purchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => purchaseService.list(),
  });

  const getPayStatus = (p: PurchaseRecord) => {
    const rem = Math.max(0, p.totalAmount - p.paidAmount);
    if (p.paidAmount === 0) return 'Unpaid';
    if (rem === 0) return 'Paid';
    return 'Partially Paid';
  };

  const summary = useMemo(() => {
    const active = purchases.filter((p) => p.status !== 'Reversed');
    const total = active.reduce((s, p) => s + p.totalAmount, 0);
    const paid = active.reduce((s, p) => s + p.paidAmount, 0);
    return {
      total,
      paid,
      remaining: Math.max(0, total - paid),
      count: purchases.length,
    };
  }, [purchases]);

  const uniqueSuppliers = useMemo(
    () => Array.from(new Set(purchases.map((p) => p.supplierName))),
    [purchases],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = purchases.filter((p) => {
      const pStatus = getPayStatus(p);
      const okQ =
        !q || p.id.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q);
      const okSup = supplierFilter === 'all' || p.supplierName === supplierFilter;
      const okPay = paymentFilter === 'all' || pStatus === paymentFilter;
      const okSt =
        statusFilter === 'all' ||
        (statusFilter === 'Cancelled / Reversed'
          ? p.status === 'Reversed'
          : p.status === statusFilter);
      return okQ && okSup && okPay && okSt;
    });

    if (sortBy === 'total-desc') return [...list].sort((a, b) => b.totalAmount - a.totalAmount);
    if (sortBy === 'remaining-desc') {
      return [...list].sort(
        (a, b) => b.totalAmount - b.paidAmount - (a.totalAmount - a.paidAmount),
      );
    }
    return list;
  }, [purchases, search, supplierFilter, paymentFilter, statusFilter, sortBy]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const clearFilters = () => {
    setSearch('');
    setDateRange('month');
    setSupplierFilter('all');
    setPaymentFilter('all');
    setStatusFilter('all');
    setSortBy('default');
    setPage(1);
  };

  return (
    <>
      {/* Page Header */}
      <section aria-label="Purchase Management Header" className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Purchase Management
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Manage supplier purchases, purchased products and outstanding payments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/suppliers-khata"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                menu_book
              </span>
              <span className="font-label text-label-lg">Suppliers</span>
            </Link>

            <Link
              to="/purchases/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span className="font-label text-label-lg">New Purchase</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Purchase Overview */}
      <section
        aria-label="Purchase Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Purchases
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(summary.total)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Paid
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(summary.paid)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/50 rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Remaining Payable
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
              Total Purchase Records
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.count} Purchases
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">description</span>
          </div>
        </article>
      </section>

      {/* Search and Filters */}
      <section
        aria-label="Purchase Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col gap-3"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
            <label htmlFor="purchase-search" className="sr-only">
              Search by purchase number or supplier name
            </label>
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              id="purchase-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by purchase number or supplier name..."
              className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Date Range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
            >
              <option value="month">This Month</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="custom">Custom Range</option>
            </select>

            <select
              aria-label="Supplier"
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
            >
              <option value="all">All Suppliers</option>
              {uniqueSuppliers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Payment Status"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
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
              aria-label="Purchase Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
            >
              <option value="all">Purchase Status</option>
              <option value="Draft">Draft</option>
              <option value="Posted">Posted</option>
              <option value="Cancelled / Reversed">Cancelled / Reversed</option>
            </select>

            <select
              aria-label="Sort purchases"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
            >
              <option value="default">Sort: Latest</option>
              <option value="total-desc">Amount: High to Low</option>
              <option value="remaining-desc">Remaining: High to Low</option>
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

      {/* Main Purchase Records Table */}
      <section
        aria-label="Purchase Records Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Purchase Records
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              View and manage all purchases recorded in your Agriculture Store.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            Showing {paged.length} of {filtered.length} purchases
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Purchase Number
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Date
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Supplier
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Items
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Total Amount
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Paid
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Remaining
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Payment Status
                </th>
                <th className="px-4 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Purchase Status
                </th>
                <th className="px-4 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.map((p) => {
                const rem = Math.max(0, p.totalAmount - p.paidAmount);
                const pStatus = getPayStatus(p);
                return (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/purchases/${p.id}`)}
                    className="hover:bg-light-surface-variant/70 transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="font-headline text-headline-sm text-light-primary">
                        {p.id}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {p.date}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-light-on-surface">
                          {p.supplierName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {p.supplierPhone}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {p.itemsCount} Items
                    </td>
                    <td className="px-4 py-4 text-right font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatPKR(p.totalAmount)}
                    </td>
                    <td className="px-4 py-4 text-right font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatPKR(p.paidAmount)}
                    </td>
                    <td
                      className={`px-4 py-4 text-right tabular-nums whitespace-nowrap ${
                        rem === 0
                          ? 'font-body text-body-md text-light-on-surface-variant'
                          : pStatus === 'Unpaid'
                            ? 'font-headline text-headline-sm text-error-30'
                            : 'font-headline text-headline-sm text-tertiary-40'
                      }`}
                    >
                      {formatPKR(rem)}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {pStatus === 'Paid' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container">
                          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                          <span className="font-label text-label-md">Paid</span>
                        </span>
                      ) : pStatus === 'Partially Paid' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-95 text-light-on-tertiary-container">
                          <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber" />
                          <span className="font-label text-label-md">Partially Paid</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-95 text-error-30">
                          <span className="w-1.5 h-1.5 rounded-full bg-error" />
                          <span className="font-label text-label-md">Unpaid</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {p.status === 'Posted' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                          Posted
                        </span>
                      ) : p.status === 'Draft' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-label text-label-md">
                          Draft
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md">
                          Reversed
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowContextMenu
                        ariaLabel={`More options for ${p.id}`}
                        items={[
                          {
                            icon: 'receipt_long',
                            label: 'View Purchase Details',
                            onClick: () => navigate(`/purchases/${p.id}`),
                          },
                          ...(p.status === 'Draft'
                            ? [
                                {
                                  icon: 'edit',
                                  label: 'Edit Draft Purchase',
                                  onClick: () => navigate(`/purchases/${p.id}/edit`),
                                },
                              ]
                            : []),
                          ...(rem > 0 && p.status !== 'Reversed'
                            ? [
                                {
                                  icon: 'payments',
                                  label: 'Make Payment',
                                  onClick: () =>
                                    navigate(`/purchases/${p.id}`, { state: { openPay: true } }),
                                },
                              ]
                            : []),
                          {
                            icon: 'menu_book',
                            label: 'View Supplier Khata',
                            onClick: () => navigate(`/suppliers-khata/${p.supplierCode}`),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={filtered.length}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="purchases"
        />
      </section>
    </>
  );
};
