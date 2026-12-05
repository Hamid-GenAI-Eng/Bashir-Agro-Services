import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR } from '@/lib/formatters';
import { stockAdjustmentSchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Commodity } from '@/types/domain';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { RowContextMenu } from '@/components/ui/RowContextMenu';

export const CommodityStockPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjCode, setAdjCode] = useState('CMD-101');
  const [adjDir, setAdjDir] = useState<'Reduce Stock (−)' | 'Add Stock (+)'>('Reduce Stock (−)');
  const [adjQty, setAdjQty] = useState('5');
  const [adjReason, setAdjReason] = useState('Moisture Shrinkage / Dryage');
  const [adjErr, setAdjErr] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: commodities = [] } = useQuery({
    queryKey: ['commodities'],
    queryFn: () => aaratService.listCommodities(),
  });

  const getStatus = (c: Commodity) => {
    if (c.availMann <= 0) return 'Out of Stock';
    if (c.availMann < c.minAlertMann) return 'Low Stock';
    return 'In Stock';
  };

  const summary = useMemo(() => {
    const totalVal = commodities.reduce((s, c) => s + c.availMann * c.avgRatePerMann, 0);
    const totalMann = commodities.reduce((s, c) => s + c.availMann, 0);
    const lowCount = commodities.filter((c) => getStatus(c) !== 'In Stock').length;
    return { count: commodities.length, totalVal, totalMann, lowCount };
  }, [commodities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = commodities.filter((c) => {
      const okQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.variety.toLowerCase().includes(q);
      const okCat = catFilter === 'all' || c.category === catFilter;
      const okSt = statusFilter === 'all' || getStatus(c) === statusFilter;
      return okQ && okCat && okSt;
    });
    if (sortBy === 'name-asc') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'stock-asc') return [...list].sort((a, b) => a.availMann - b.availMann);
    if (sortBy === 'value-desc') {
      return [...list].sort(
        (a, b) => b.availMann * b.avgRatePerMann - a.availMann * a.avgRatePerMann,
      );
    }
    return list;
  }, [commodities, search, catFilter, statusFilter, sortBy]);

  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const openAdjustFor = (code?: string) => {
    setAdjCode(code || commodities[0]?.code || 'CMD-101');
    setAdjErr(null);
    setAdjOpen(true);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjErr(null);
    const parsed = stockAdjustmentSchema.safeParse({
      type: adjDir,
      quantity: adjQty,
      reason: adjReason,
    });
    if (!parsed.success) {
      setAdjErr(parsed.error.issues[0]?.message || 'Invalid adjustment');
      return;
    }
    await aaratService.adjustCommodity(
      adjCode,
      parsed.data.type,
      parsed.data.quantity,
      parsed.data.reason,
    );
    await queryClient.invalidateQueries();
    setAdjOpen(false);
    showToast('Commodity stock adjustment saved', 'success');
  };

  const resetFilters = () => {
    setSearch('');
    setCatFilter('all');
    setStatusFilter('all');
    setSortBy('default');
    setPage(1);
  };

  return (
    <>
      {/* Page Header & Primary Actions */}
      <section
        aria-label="Commodity Stock Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Commodity Stock</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Separate Aarat commodity pool — track available net quantities, weighted average
            purchase rates, and stock movements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => openAdjustFor()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              tune
            </span>
            <span className="font-label text-label-lg">Stock Adjustment</span>
          </button>

          <Link
            to="/aarat/commodities/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">Add Commodity</span>
          </Link>
        </div>
      </section>

      {/* Inventory Overview (4 Compact KPI Cards) */}
      <section
        aria-label="Commodity Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Total Commodities
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.count} Active
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">grain</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Estimated Stock Value
            </span>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(summary.totalVal)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Available Net Weight
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatNumber(summary.totalMann, 2)} Mann
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">scale</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/50 rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Low / Out of Stock
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {summary.lowCount} {summary.lowCount === 1 ? 'Commodity' : 'Commodities'}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">warning</span>
          </div>
        </article>
      </section>

      {/* Search & Filter Bar */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
          <label htmlFor="commodity-search" className="sr-only">
            Search by commodity name, grade or code
          </label>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            id="commodity-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by commodity name, variety or code..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Commodity category filter"
            className="inline-flex flex-wrap items-center bg-light-surface-variant border border-light-outline rounded p-0.5 gap-0.5"
          >
            {['all', 'Rice / Paddy', 'Grains', 'Oilseeds', 'Fiber'].map((cat) => {
              const active = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCatFilter(cat);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-sm whitespace-nowrap cursor-pointer font-label text-label-md ${
                    active
                      ? 'bg-light-surface text-light-on-surface border border-light-outline'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {cat === 'all' ? 'All' : cat}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Stock Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">Stock Status</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>

          <select
            aria-label="Sort commodities"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="default">Sort: Default</option>
            <option value="name-asc">Name (A–Z)</option>
            <option value="stock-asc">Stock: Low to High</option>
            <option value="value-desc">Value: High to Low</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded text-light-primary hover:bg-primary-99 transition-colors duration-state-change whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            <span className="font-label text-label-md">Clear Filters</span>
          </button>
        </div>
      </section>

      {/* Commodities Table */}
      <section
        aria-label="Commodities and Stock Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th
                  scope="col"
                  className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Commodity
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Category
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Base &amp; Conv. Unit
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Available Qty
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Avg. Purchase Rate
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Est. Stock Value
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
                >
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
                    No commodities match the active filters.
                  </td>
                </tr>
              ) : (
                paged.map((c) => {
                  const st = getStatus(c);
                  const estVal = c.availMann * c.avgRatePerMann;
                  const kg = Math.round(c.availMann * c.kgPerMann);
                  return (
                    <tr
                      key={c.code}
                      onClick={() => navigate(`/aarat/commodities/${c.code}`)}
                      className="hover:bg-light-surface-variant/70 transition-colors duration-state-change cursor-pointer"
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {c.name}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {c.variety} • {c.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                          {c.category}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-body text-body-md text-light-on-surface whitespace-nowrap">
                        KG ({c.kgPerMann} KG / Mann)
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex flex-col">
                          <span
                            className={`font-headline text-headline-sm tabular-nums ${
                              st === 'Low Stock'
                                ? 'text-tertiary-40'
                                : st === 'Out of Stock'
                                  ? 'text-error-30'
                                  : 'text-light-on-surface'
                            }`}
                          >
                            {formatNumber(c.availMann, 2)} Mann
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {formatNumber(kg)} KG
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatPKR(c.avgRatePerMann)} / Mann
                      </td>
                      <td className="px-5 py-4 text-right font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                        {formatPKR(estVal)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap ${
                            st === 'In Stock'
                              ? 'bg-secondary-95 text-light-on-secondary-container'
                              : st === 'Low Stock'
                                ? 'bg-tertiary-95 text-light-on-tertiary-container'
                                : 'bg-error-95 text-error-30'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              st === 'In Stock'
                                ? 'bg-agriculture-green'
                                : st === 'Low Stock'
                                  ? 'bg-harvest-amber'
                                  : 'bg-error'
                            }`}
                          />
                          <span>{st}</span>
                        </span>
                      </td>
                      <td
                        className="px-5 py-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowContextMenu
                          items={[
                            {
                              icon: 'menu_book',
                              label: 'Full Stock Ledger',
                              onClick: () => navigate(`/aarat/commodities/${c.code}`),
                            },
                            {
                              icon: 'tune',
                              label: 'Stock Adjustment',
                              onClick: () => openAdjustFor(c.code),
                            },
                            {
                              icon: 'edit',
                              label: 'Edit Commodity',
                              onClick: () => navigate(`/aarat/commodities/${c.code}/edit`),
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
          itemLabel="commodities"
        />
      </section>

      {/* Stock Adjustment Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Commodity Stock Adjustment"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAdjustSubmit} className="flex flex-col gap-4">
          {adjErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 text-body-sm">{adjErr}</div>
          )}
          <div>
            <label
              htmlFor="adj-commodity"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Commodity
            </label>
            <select
              id="adj-commodity"
              value={adjCode}
              onChange={(e) => setAdjCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              {commodities.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({formatNumber(c.availMann, 2)} Mann)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="adj-direction"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Direction
              </label>
              <select
                id="adj-direction"
                value={adjDir}
                onChange={(e) =>
                  setAdjDir(e.target.value as 'Reduce Stock (−)' | 'Add Stock (+)')
                }
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Reduce Stock (−)">Decrease (−)</option>
                <option value="Add Stock (+)">Increase (+)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="adj-qty"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Quantity (Mann)
              </label>
              <input
                id="adj-qty"
                type="number"
                min={0.1}
                step={0.1}
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="adj-reason"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Reason (Required)
            </label>
            <select
              id="adj-reason"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              <option value="Moisture Shrinkage / Dryage">Moisture Shrinkage / Dryage</option>
              <option value="Weighbridge Reconciliation">Weighbridge Reconciliation</option>
              <option value="Cleaning / Grading Loss">Cleaning / Grading Loss</option>
              <option value="Spoilage / Damage">Spoilage / Damage</option>
            </select>
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAdjOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Save Adjustment
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
