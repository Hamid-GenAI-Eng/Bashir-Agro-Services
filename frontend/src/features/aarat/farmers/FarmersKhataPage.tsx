import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatPKR } from '@/lib/formatters';
import { useToast } from '@/contexts/ToastContext';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';

export const FarmersKhataPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'due' | 'zero'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers'],
    queryFn: () => aaratService.listFarmers(),
  });

  const summary = useMemo(() => {
    const totalPayable = farmers.reduce((s, f) => s + f.currentPayable, 0);
    const dueCount = farmers.filter((f) => f.currentPayable > 0).length;
    const settledCount = farmers.filter((f) => f.currentPayable === 0).length;
    return { count: farmers.length, totalPayable, dueCount, settledCount };
  }, [farmers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return farmers.filter((f) => {
      const okQ =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.phone.includes(q) ||
        f.village.toLowerCase().includes(q) ||
        f.code.toLowerCase().includes(q);
      const okBal =
        balanceFilter === 'all' ||
        (balanceFilter === 'due' ? f.currentPayable > 0 : f.currentPayable === 0);
      const okSt = statusFilter === 'all' || f.status === statusFilter;
      const okDt = !dateFilter || f.isoDate === dateFilter;
      return okQ && okBal && okSt && okDt;
    });
  }, [farmers, search, balanceFilter, statusFilter, dateFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Farmers Khata Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Farmers Khata</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage farmer profiles, commodity payables, and payment settlements.
          </p>
        </div>

        <Link
          to="/aarat/farmers/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span className="font-label text-label-lg">Add Farmer</span>
        </Link>
      </section>

      {/* 4 Summary KPI Cards */}
      <section
        aria-label="Farmers Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Farmers
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">agriculture</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.count}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Registered Aarat growers
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/60 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              Total Farmer Payable
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(summary.totalPayable)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Amount owed to farmers
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Farmers With Payable
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">pending_actions</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.dueCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Pending settlement
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Settled Accounts
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {summary.settledCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Zero balance accounts
            </span>
          </div>
        </article>
      </section>

      {/* Search & Filters */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
          <label htmlFor="farmer-search" className="sr-only">
            Search farmer name, phone or village
          </label>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            id="farmer-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search farmer name, phone, or village..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by balance"
            value={balanceFilter}
            onChange={(e) => {
              setBalanceFilter(e.target.value as 'all' | 'due' | 'zero');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          >
            <option value="all">All Balances</option>
            <option value="due">Payable Due (&gt; 0)</option>
            <option value="zero">Zero / Settled</option>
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
            aria-label="Filter by last purchase date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          />

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setBalanceFilter('all');
              setStatusFilter('all');
              setDateFilter('');
              setPage(1);
            }}
            className="px-3.5 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-variant font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      </section>

      {/* Farmers Table */}
      <section
        aria-label="Farmers Khata Directory"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-6 pr-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Farmer
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Phone &amp; Village
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Opening Balance
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Current Payable
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Last Purchase
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="pl-3 pr-6 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No farmers match the current filters.
                  </td>
                </tr>
              ) : (
                paged.map((f) => (
                  <tr
                    key={f.code}
                    onClick={() => navigate(`/aarat/farmers/${f.code}`)}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="pl-6 pr-3 py-4 whitespace-nowrap">
                      <Link to={`/aarat/farmers/${f.code}`} className="flex items-center gap-3 group">
                        <div className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-sm flex items-center justify-center shrink-0">
                          {f.initials}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface group-hover:text-light-primary">
                            {f.name}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {f.code}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-light-on-surface tabular-nums">
                          {f.phone}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {f.village}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-right font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatPKR(f.openingBalance)}
                    </td>
                    <td
                      className={`px-3 py-4 text-right tabular-nums whitespace-nowrap ${
                        f.currentPayable > 0
                          ? 'text-tertiary-40 font-headline text-headline-sm'
                          : 'text-light-on-secondary-container font-body text-body-md'
                      }`}
                    >
                      {formatPKR(f.currentPayable)}
                    </td>
                    <td className="px-3 py-4 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {f.lastPurchase}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      {f.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-error" />
                          <span>Inactive</span>
                        </span>
                      )}
                    </td>
                    <td
                      className="pl-3 pr-6 py-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowContextMenu
                        ariaLabel={`More actions for ${f.name}`}
                        items={[
                          {
                            icon: 'menu_book',
                            label: 'View Khata',
                            onClick: () => navigate(`/aarat/farmers/${f.code}`),
                          },
                          {
                            icon: 'edit',
                            label: 'Edit Farmer',
                            onClick: () => navigate(`/aarat/farmers/${f.code}/edit`),
                          },
                          ...(f.currentPayable > 0
                            ? [
                                {
                                  icon: 'payments',
                                  label: 'Make Payment',
                                  onClick: () =>
                                    navigate(`/aarat/farmers/${f.code}`, {
                                      state: { openPay: true },
                                    }),
                                },
                              ]
                            : []),
                          {
                            icon: 'scale',
                            label: 'View Aarat Purchases',
                            onClick: () => navigate('/aarat/purchases'),
                          },
                          {
                            icon: 'block',
                            label:
                              f.status === 'Active' ? 'Deactivate Farmer' : 'Activate Farmer',
                            danger: f.status === 'Active',
                            onClick: () =>
                              showToast(
                                f.status === 'Active'
                                  ? `${f.name} deactivated`
                                  : `${f.name} activated`,
                                'info',
                              ),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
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
          itemLabel="farmers"
        />
      </section>
    </>
  );
};
