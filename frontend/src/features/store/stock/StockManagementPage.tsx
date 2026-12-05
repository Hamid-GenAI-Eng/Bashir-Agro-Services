import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { stockService } from '@/services/stockService';
import { formatPKR } from '@/lib/formatters';
import { Product, StockStatus } from '@/types/domain';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';

export const StockManagementPage: React.FC = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
  });

  const getStockStatus = (p: Product): StockStatus => {
    if (p.availableQty <= 0) return 'Out of Stock';
    if (p.availableQty <= p.minStock) return 'Low Stock';
    return 'In Stock';
  };

  const getCategoryBadgeClass = (category: Product['category']) => {
    if (category === 'Seeds') return 'bg-secondary-95 text-light-on-secondary-container';
    if (category === 'Fertilizers') return 'bg-primary-95 text-light-on-primary-container';
    return 'bg-tertiary-95 text-light-on-tertiary-container';
  };

  const summary = useMemo(() => {
    const totalValue = products.reduce((s, p) => s + p.availableQty * p.purchasePrice, 0);
    const lowStock = products.filter((p) => getStockStatus(p) === 'Low Stock').length;
    const outOfStock = products.filter((p) => getStockStatus(p) === 'Out of Stock').length;
    return {
      count: products.length,
      totalValue,
      lowStock,
      outOfStock,
    };
  }, [products]);

  const uniqueBrands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand))),
    [products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const st = getStockStatus(p);
      const okQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q);
      const okCat = catFilter === 'all' || p.category.startsWith(catFilter);
      const okSt = statusFilter === 'all' || st === statusFilter;
      const okBr = brandFilter === 'all' || p.brand === brandFilter;
      return okQ && okCat && okSt && okBr;
    });

    if (sortBy === 'name-asc') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'stock-asc') return [...list].sort((a, b) => a.availableQty - b.availableQty);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.salePrice - a.salePrice);
    return list;
  }, [products, search, catFilter, statusFilter, brandFilter, sortBy]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const clearFilters = () => {
    setSearch('');
    setCatFilter('all');
    setStatusFilter('all');
    setBrandFilter('all');
    setSortBy('default');
    setPage(1);
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Stock Management Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Stock Management
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage and monitor your seeds, pesticides and fertilizers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const target = products[0];
              if (target) navigate(`/stock/${target.code}`, { state: { openAdjustment: true } });
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
              tune
            </span>
            <span className="font-label text-label-lg">Stock Adjustment</span>
          </button>

          <Link
            to="/stock/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span className="font-label text-label-lg">Add Product</span>
          </Link>
        </div>
      </section>

      {/* Inventory Overview */}
      <section
        aria-label="Inventory Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Total Products
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.count} Products
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">inventory_2</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Total Stock Value
            </span>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(summary.totalValue)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Low Stock
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {summary.lowStock} Products
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">warning</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Out of Stock
            </span>
            <span className="font-metric text-metric-lg text-error-30 tabular-nums">
              {summary.outOfStock} Products
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-error-95 text-error-30 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">error</span>
          </div>
        </article>
      </section>

      {/* Search & Filter Bar */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
          <label htmlFor="product-search" className="sr-only">
            Search by product name, brand or product code
          </label>
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            id="product-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by product name, brand or product code..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Category filter"
            className="inline-flex flex-wrap items-center bg-light-surface-variant border border-light-outline rounded p-0.5 gap-0.5"
          >
            {[
              { id: 'all', label: 'All Categories' },
              { id: 'Seed', label: 'Seeds' },
              { id: 'Pesticide', label: 'Pesticides' },
              { id: 'Fertilizer', label: 'Fertilizers' },
            ].map((tab) => {
              const active = catFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCatFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-sm whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-surface text-light-on-surface border border-light-outline'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">{tab.label}</span>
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
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="all">Stock Status</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>

          <select
            aria-label="Brand or Company"
            value={brandFilter}
            onChange={(e) => {
              setBrandFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="all">Brand / Company</option>
            {uniqueBrands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-md"
          >
            <option value="default">Sort: Default</option>
            <option value="name-asc">Name (A–Z)</option>
            <option value="stock-asc">Stock: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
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

      {/* Products & Stock Table */}
      <section
        aria-label="Products and Stock Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Product
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Category
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Packing
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Available Stock
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Purchase Price
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Sale Price
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Stock Status
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.map((p) => {
                const st = getStockStatus(p);
                return (
                  <tr
                    key={p.code}
                    onClick={() => navigate(`/stock/${p.code}`)}
                    className="hover:bg-light-surface-variant/70 transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-light-on-surface">
                          {p.name}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {p.brand} • {p.code}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${getCategoryBadgeClass(p.category)}`}
                      >
                        {p.category}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-light-on-surface whitespace-nowrap">
                      <span className="font-body text-body-md">{p.packing}</span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <span
                        className={`font-headline text-headline-sm tabular-nums ${
                          st === 'Out of Stock'
                            ? 'text-error-30'
                            : st === 'Low Stock'
                              ? 'text-tertiary-40'
                              : 'text-light-on-surface'
                        }`}
                      >
                        {p.availableQty} {p.unit}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      <span className="font-body text-body-md">{formatPKR(p.purchasePrice)}</span>
                    </td>
                    <td className="px-5 py-4 text-right text-light-on-surface tabular-nums whitespace-nowrap">
                      <span className="font-label text-label-lg">{formatPKR(p.salePrice)}</span>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {st === 'In Stock' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green shrink-0" />
                          <span className="font-label text-label-md">In Stock</span>
                        </span>
                      ) : st === 'Low Stock' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-95 text-light-on-tertiary-container whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber shrink-0" />
                          <span className="font-label text-label-md">Low Stock</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-95 text-error-30 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-error shrink-0" />
                          <span className="font-label text-label-md">Out of Stock</span>
                        </span>
                      )}
                    </td>
                    <td
                      className="px-5 py-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowContextMenu
                        ariaLabel={`More options for ${p.name}`}
                        items={[
                          {
                            icon: 'history',
                            label: 'Full Stock Ledger',
                            onClick: () => navigate(`/stock/${p.code}`),
                          },
                          {
                            icon: 'tune',
                            label: 'Adjust Stock',
                            onClick: () =>
                              navigate(`/stock/${p.code}`, { state: { openAdjustment: true } }),
                          },
                          {
                            icon: 'edit',
                            label: 'Edit Product',
                            onClick: () => navigate(`/stock/${p.code}/edit`),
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
          itemLabel="products"
        />
      </section>
    </>
  );
};
