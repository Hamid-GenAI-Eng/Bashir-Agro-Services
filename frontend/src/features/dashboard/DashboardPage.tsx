import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChartDataPoint,
  ChartPeriod,
  dashboardService,
  DateRangePreset,
} from '@/services/dashboardService';
import { stockService } from '@/services/stockService';
import { khataService } from '@/services/khataService';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR } from '@/lib/formatters';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

function computeNiceAxisMax(highestVal: number): number {
  if (!Number.isFinite(highestVal) || highestVal <= 0) {
    return 40000;
  }
  const rawStep = highestVal / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / magnitude;
  const niceMultipliers = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10];
  const chosen = niceMultipliers.find((m) => m >= norm) ?? 10;
  return Math.max(4, Math.ceil(chosen * magnitude * 4));
}

function formatAxisTick(val: number): string {
  if (val <= 0) return 'PKR 0';
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `PKR ${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `PKR ${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `PKR ${Math.round(val)}`;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [dateRange, setDateRange] = useState<DateRangePreset>('today');
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('daily');
  const [txFilter, setTxFilter] = useState<'all' | 'store' | 'aarat'>('all');
  const [newTxOpen, setNewTxOpen] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<{
    point: ChartDataPoint;
    leftPct: number;
  } | null>(null);
  const txMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!newTxOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (txMenuRef.current && !txMenuRef.current.contains(e.target as Node)) {
        setNewTxOpen(false);
      }
    };
    document.addEventListener('click', onOutside);
    return () => document.removeEventListener('click', onOutside);
  }, [newTxOpen]);

  const { data: snapshot } = useQuery({
    queryKey: ['dashboard', dateRange],
    queryFn: () => dashboardService.getSnapshot(dateRange),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => khataService.listCustomers(),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => khataService.listSuppliers(),
  });

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers'],
    queryFn: () => aaratService.listFarmers(),
  });

  const kpis = snapshot?.kpis ?? {
    todaySales: 0,
    todayPurchases: 0,
    cashInHand: 0,
    customerReceivables: 0,
    supplierPayables: 0,
    estimatedNetProfit: 0,
  };

  const storeSummary = snapshot?.storeSummary ?? {
    todaySales: 0,
    stockValue: 0,
    lowStockCount: 0,
    customerOutstanding: 0,
  };

  const aaratSummary = snapshot?.aaratSummary ?? {
    todayAaratSales: 0,
    todayFarmerPurchases: 0,
    totalCommodityKg: 0,
    farmerOutstanding: 0,
  };

  const chartData = snapshot?.chartSeries[chartPeriod] ?? [];
  const filteredTransactions = (snapshot?.recentTransactions ?? []).filter(
    (tx) => txFilter === 'all' || tx.division === txFilter,
  );

  const lowStockItems = products.filter((p) => p.availableQty <= p.minStock).slice(0, 5);
  const topCustomers = customers
    .filter((c) => c.storeBalance + c.aaratBalance > 0)
    .slice(0, 4);
  const payableParties = [
    ...suppliers
      .filter((s) => s.currentBalance > 0)
      .slice(0, 2)
      .map((s) => ({
        name: s.name,
        balance: s.currentBalance,
        type: 'Supplier' as const,
        to: `/suppliers-khata/${s.code}`,
      })),
    ...farmers
      .filter((f) => f.currentPayable > 0)
      .slice(0, 2)
      .map((f) => ({
        name: f.name,
        balance: f.currentPayable,
        type: 'Farmer' as const,
        to: `/aarat/farmers/${f.code}`,
      })),
  ];

  // Dynamic SVG chart geometry scaling to highest sales or purchases value
  const startX = 94;
  const endX = 932;
  const baseY = 210;
  const highestChartVal = chartData.reduce(
    (max, pt) => Math.max(max, pt.sales || 0, pt.purchases || 0),
    0,
  );
  const maxVal = computeNiceAxisMax(highestChartVal);
  const yTicks = [maxVal, maxVal * 0.75, maxVal * 0.5, maxVal * 0.25, 0];
  const chartH = 190;
  const slotW = chartData.length ? (endX - startX) / chartData.length : 100;
  const barW = Math.min(28, slotW * 0.28);

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  return (
    <>
      {/* Section A: Welcome Header */}
      <section
        aria-label="Welcome and Quick Actions"
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h2
            data-design-text-token="headline-lg"
            className="font-headline text-headline-lg text-light-on-surface"
          >
            {timeGreeting}, {user?.name || 'Owner'}!
          </h2>
          <p
            data-design-text-token="body-md"
            className="font-body text-body-md text-light-on-surface-variant"
          >
            Here&apos;s what&apos;s happening with your business today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date-Range Selector */}
          <div
            role="group"
            aria-label="Date range"
            className="inline-flex flex-wrap items-center bg-light-surface border border-light-outline rounded p-1 gap-0.5"
          >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'custom', label: 'Custom Range', icon: 'calendar_today' },
              ] as const
            ).map((opt) => {
              const active = dateRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  className={`px-3 py-1.5 rounded-sm whitespace-nowrap transition-colors duration-state-change cursor-pointer inline-flex items-center gap-1 ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-variant'
                  }`}
                >
                  {'icon' in opt && (
                    <span className="material-symbols-outlined text-[15px]">{opt.icon}</span>
                  )}
                  <span data-design-text-token="label-md" className="font-label text-label-md">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* + New Transaction Dropdown */}
          <div ref={txMenuRef} className="relative inline-block">
            <button
              id="new-tx-trigger"
              type="button"
              aria-haspopup="true"
              aria-expanded={newTxOpen}
              onClick={() => setNewTxOpen((v) => !v)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 whitespace-nowrap transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span data-design-text-token="label-lg" className="font-label text-label-lg">
                New Transaction
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                expand_more
              </span>
            </button>

            {newTxOpen && (
              <ul
                role="menu"
                id="menu-new-tx"
                className="absolute right-0 mt-2 w-60 bg-light-surface border border-light-outline rounded-md py-1.5 shadow-sm z-30"
              >
                <li
                  role="menuitem"
                  onClick={() => {
                    setNewTxOpen(false);
                    navigate('/sales/new');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-light-surface-variant cursor-pointer text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-secondary">
                    point_of_sale
                  </span>
                  <span className="font-body text-body-md">New Sale</span>
                </li>
                <li
                  role="menuitem"
                  onClick={() => {
                    setNewTxOpen(false);
                    navigate('/purchases/new');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-light-surface-variant cursor-pointer text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-primary">
                    shopping_cart
                  </span>
                  <span className="font-body text-body-md">New Purchase</span>
                </li>
                <li role="separator" className="my-1 border-t border-light-outline" />
                <li
                  role="menuitem"
                  onClick={() => {
                    setNewTxOpen(false);
                    navigate('/aarat/purchases/new');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-light-surface-variant cursor-pointer text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px] text-harvest-amber">
                    agriculture
                  </span>
                  <span className="font-body text-body-md">Farmer Purchase</span>
                </li>
                <li
                  role="menuitem"
                  onClick={() => {
                    setNewTxOpen(false);
                    navigate('/aarat/sales/new');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-light-surface-variant cursor-pointer text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px] text-harvest-amber">
                    local_shipping
                  </span>
                  <span className="font-body text-body-md">Aarat Sale</span>
                </li>
                <li role="separator" className="my-1 border-t border-light-outline" />
                <li
                  role="menuitem"
                  onClick={() => {
                    setNewTxOpen(false);
                    navigate('/sales');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-light-surface-variant cursor-pointer text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-secondary">
                    south_west
                  </span>
                  <span className="font-body text-body-md">Receive Payment</span>
                </li>
                <li
                  role="menuitem"
                  onClick={() => {
                    setNewTxOpen(false);
                    navigate('/purchases');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2 hover:bg-light-surface-variant cursor-pointer text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                    north_east
                  </span>
                  <span className="font-body text-body-md">Make Payment</span>
                </li>
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Section B: Business Overview (6 Financial KPI Cards) */}
      <section
        aria-label="Business Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch"
      >
        {/* KPI 1 */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-3">
            <h3 className="font-label text-label-lg text-light-on-surface-variant">
              Today&apos;s Sales
            </h3>
            <div className="w-9 h-9 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">payments</span>
            </div>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(kpis.todaySales)}
            </p>
            <p className="font-body text-body-sm text-light-on-secondary-container flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              <span>Store &amp; Aarat sales in selected range</span>
            </p>
          </div>
        </article>

        {/* KPI 2 */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-3">
            <h3 className="font-label text-label-lg text-light-on-surface-variant">
              Today&apos;s Purchases
            </h3>
            <div className="w-9 h-9 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
            </div>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(kpis.todayPurchases)}
            </p>
            <p className="font-body text-body-sm text-tertiary-40 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">inventory_2</span>
              <span>Supplier &amp; farmer purchases in range</span>
            </p>
          </div>
        </article>

        {/* KPI 3 */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-3">
            <h3 className="font-label text-label-lg text-light-on-surface-variant">
              Cash in Hand
            </h3>
            <div className="w-9 h-9 rounded bg-light-surface-variant text-light-on-surface border border-light-outline flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
            </div>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(kpis.cashInHand)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Shop cash drawer &amp; daily till
            </p>
          </div>
        </article>

        {/* KPI 4 */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-3">
            <h3 className="font-label text-label-lg text-light-on-surface-variant">
              Customer Receivables
            </h3>
            <div className="w-9 h-9 rounded bg-primary-99 text-light-primary border border-light-outline flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">south_west</span>
            </div>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(kpis.customerReceivables)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Amount customers owe the business.
            </p>
          </div>
        </article>

        {/* KPI 5 */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-3">
            <h3 className="font-label text-label-lg text-light-on-surface-variant">
              Supplier Payables
            </h3>
            <div className="w-9 h-9 rounded bg-tertiary-95 text-tertiary-40 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">north_east</span>
            </div>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(kpis.supplierPayables)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Amount the business owes suppliers.
            </p>
          </div>
        </article>

        {/* KPI 6 */}
        <article className="h-full bg-secondary-99 border border-agriculture-green/30 rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-3">
            <h3 className="font-label text-label-lg text-light-on-secondary-container">
              Estimated Net Profit
            </h3>
            <div className="w-9 h-9 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">savings</span>
            </div>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(kpis.estimatedNetProfit)}
            </p>
            <p className="font-body text-body-sm text-light-on-secondary-container">
              Combined Store &amp; Aarat margin today
            </p>
          </div>
        </article>
      </section>

      {/* Section C: Business Performance Chart */}
      <section
        aria-label="Business Performance"
        className="bg-light-surface border border-light-outline rounded-md p-5 sm:p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Business Performance
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Track your sales and purchases over time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-primary-teal inline-block" />
                <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
                  Sales (PKR)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-harvest-amber inline-block" />
                <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
                  Purchases (PKR)
                </span>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Chart period"
              className="inline-flex items-center bg-light-surface-variant border border-light-outline rounded p-0.5"
            >
              {(['daily', 'weekly', 'monthly'] as const).map((period) => {
                const active = chartPeriod === period;
                return (
                  <button
                    key={period}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setChartPeriod(period)}
                    className={`px-3 py-1 rounded-sm whitespace-nowrap cursor-pointer capitalize ${
                      active
                        ? 'bg-light-surface text-light-on-surface border border-light-outline'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    <span className="font-label text-label-md">{period}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Chart Container with Interactive Tooltip */}
        <div className="relative w-full">
          {hoveredBar && (
            <div
              style={{ left: `${hoveredBar.leftPct}%`, top: '8px' }}
              className="absolute z-10 pointer-events-none bg-deep-forest-navy text-light-on-sidebar rounded px-3 py-2 shadow-sm min-w-[170px]"
            >
              <p className="font-label text-label-md text-primary-95 mb-1">
                {hoveredBar.point.label}
              </p>
              <div className="flex items-center justify-between gap-4">
                <span className="font-body text-body-sm text-light-sidebar-muted">Sales</span>
                <span className="font-label text-label-md tabular-nums">
                  {formatPKR(hoveredBar.point.sales)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="font-body text-body-sm text-light-sidebar-muted">Purchases</span>
                <span className="font-label text-label-md tabular-nums">
                  {formatPKR(hoveredBar.point.purchases)}
                </span>
              </div>
            </div>
          )}

          <div id="performance-chart" className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 960 250"
              className="w-full h-64 min-w-[640px]"
              role="img"
              aria-label="Sales and Purchases comparison chart"
            >
              <line x1="78" y1="20" x2="940" y2="20" stroke="#E5EBE7" strokeWidth="1" />
              <line x1="78" y1="67" x2="940" y2="67" stroke="#E5EBE7" strokeWidth="1" />
              <line x1="78" y1="115" x2="940" y2="115" stroke="#E5EBE7" strokeWidth="1" />
              <line x1="78" y1="162" x2="940" y2="162" stroke="#E5EBE7" strokeWidth="1" />
              <line x1="78" y1="210" x2="940" y2="210" stroke="#E5EBE7" strokeWidth="1" />

              {[24, 71, 119, 166, 214].map((yPos, i) => (
                <text
                  key={yPos}
                  x="70"
                  y={yPos}
                  textAnchor="end"
                  fill="#667477"
                  fontFamily="DM Sans, sans-serif"
                  fontSize="12"
                >
                  {formatAxisTick(yTicks[i] ?? 0)}
                </text>
              ))}

              <g id="chart-bars">
                {chartData.map((d, idx) => {
                  const cx = startX + slotW * idx + slotW / 2;
                  const salesH = Math.max(
                    0,
                    Math.min(chartH, Math.round((d.sales / maxVal) * chartH)),
                  );
                  const purchH = Math.max(
                    0,
                    Math.min(chartH, Math.round((d.purchases / maxVal) * chartH)),
                  );
                  const leftPct = Math.min(78, Math.max(8, (cx / 960) * 100 - 8));
                  return (
                    <g
                      key={d.label}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredBar({ point: d, leftPct })}
                      onMouseLeave={() => setHoveredBar(null)}
                    >
                      <rect
                        x={cx - slotW / 2}
                        y={20}
                        width={slotW}
                        height={190}
                        fill="transparent"
                      />
                      <rect
                        x={cx - barW - 3}
                        y={baseY - salesH}
                        width={barW}
                        height={salesH}
                        rx="4"
                        fill="#087E8B"
                      />
                      <rect
                        x={cx + 3}
                        y={baseY - purchH}
                        width={barW}
                        height={purchH}
                        rx="4"
                        fill="#E9A23B"
                      />
                      <text
                        x={cx}
                        y={234}
                        textAnchor="middle"
                        fill="#667477"
                        fontFamily="DM Sans, sans-serif"
                        fontSize="12"
                      >
                        {d.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        </div>
      </section>

      {/* Section D: Business Division Performance */}
      <section
        aria-label="Business Division Performance"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
      >
        {/* Agriculture Store Summary */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 sm:p-6 flex flex-col justify-between gap-5">
          <header className="flex items-center justify-between gap-3 pb-4 border-b border-light-outline">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">storefront</span>
              </div>
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Agriculture Store
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Seeds, pesticides, fertilizers &amp; retail khata
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md whitespace-nowrap shrink-0">
              Retail Division
            </span>
          </header>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Today&apos;s Store Sales
              </span>
              <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                {formatPKR(storeSummary.todaySales)}
              </span>
            </div>
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Store Stock Value
              </span>
              <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                {formatPKR(storeSummary.stockValue)}
              </span>
            </div>
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Low Stock Products
              </span>
              <span className="font-metric text-metric-md text-tertiary-40 tabular-nums">
                {storeSummary.lowStockCount} Items
              </span>
            </div>
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Customer Outstanding
              </span>
              <span className="font-metric text-metric-md text-light-on-secondary-container tabular-nums">
                {formatPKR(storeSummary.customerOutstanding)}
              </span>
            </div>
          </div>
        </article>

        {/* Aarat Trading Summary */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 sm:p-6 flex flex-col justify-between gap-5">
          <header className="flex items-center justify-between gap-3 pb-4 border-b border-light-outline">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">agriculture</span>
              </div>
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Aarat Trading
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Wheat, rice &amp; beans procurement and wholesale
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md whitespace-nowrap shrink-0">
              Commodity Division
            </span>
          </header>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Today&apos;s Aarat Sales
              </span>
              <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                {formatPKR(aaratSummary.todayAaratSales)}
              </span>
            </div>
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Today&apos;s Farmer Purchases
              </span>
              <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                {formatPKR(aaratSummary.todayFarmerPurchases)}
              </span>
            </div>
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Total Commodity Stock
              </span>
              <span className="font-metric text-metric-md text-light-primary tabular-nums">
                {formatNumber(aaratSummary.totalCommodityKg)} kg
              </span>
            </div>
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Farmer Outstanding
              </span>
              <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                {formatPKR(aaratSummary.farmerOutstanding)}
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* Section E: Low Stock Alerts */}
      <section
        aria-label="Low Stock Alerts"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-harvest-amber">warning</span>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Low Stock Alerts
            </h2>
          </div>
          <Link
            to="/stock"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-surface text-light-primary border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="font-label text-label-lg">View All Stock</span>
            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </Link>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Product Name
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Category
                </th>
                <th scope="col" className="px-5 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Available Stock
                </th>
                <th scope="col" className="px-5 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Minimum Stock
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="px-5 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {lowStockItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-6 text-center font-body text-body-sm text-light-on-surface-variant"
                  >
                    No low stock alerts right now.
                  </td>
                </tr>
              ) : (
                lowStockItems.map((item) => {
                const isCritical = item.availableQty <= 6;
                return (
                  <tr
                    key={item.code}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                  >
                    <td className="px-5 py-3.5 text-light-on-surface whitespace-nowrap">
                      <span className="font-label text-label-lg">{item.name}</span>
                    </td>
                    <td className="px-5 py-3.5 text-light-on-surface-variant whitespace-nowrap">
                      <span className="font-body text-body-sm">{item.category}</span>
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right tabular-nums whitespace-nowrap ${
                        isCritical ? 'text-error-30' : 'text-light-on-surface'
                      }`}
                    >
                      <span className="font-label text-label-lg">
                        {item.availableQty} {item.unit.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      <span className="font-body text-body-sm">
                        {item.minStock} {item.unit.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {isCritical ? (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-95 text-error-30 whitespace-nowrap"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-error shrink-0" />
                          <span className="font-label text-label-md whitespace-nowrap">
                            Critical
                          </span>
                        </span>
                      ) : (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-95 text-light-on-tertiary-container whitespace-nowrap"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber shrink-0" />
                          <span className="font-label text-label-md whitespace-nowrap">
                            Low Stock
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          showToast(`Creating purchase order to reorder: ${item.name}`, 'info');
                          navigate('/purchases/new', { state: { reorderProductCode: item.code } });
                        }}
                        className={`px-3 py-1 rounded transition-colors duration-state-change cursor-pointer ${
                          isCritical
                            ? 'bg-light-primary text-light-on-primary hover:bg-primary-teal/90'
                            : 'bg-light-surface text-light-primary border border-light-outline hover:bg-primary-99'
                        }`}
                      >
                        <span className="font-label text-label-md">Reorder</span>
                      </button>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section F: Recent Transactions */}
      <section
        aria-label="Recent Transactions"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Recent Transactions
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter transactions by division"
              className="inline-flex items-center bg-light-surface-variant border border-light-outline rounded p-0.5"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'store', label: 'Agri Store' },
                  { id: 'aarat', label: 'Aarat' },
                ] as const
              ).map((tab) => {
                const active = txFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTxFilter(tab.id)}
                    className={`px-3 py-1 rounded-sm whitespace-nowrap cursor-pointer ${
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

            <Link
              to="/sales"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-surface text-light-primary border border-light-outline hover:bg-light-surface-variant whitespace-nowrap transition-colors duration-state-change"
            >
              <span className="font-label text-label-lg">View All Transactions</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Transaction ID
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Date
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Party Name
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Transaction Type
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Business Division
                </th>
                <th scope="col" className="px-5 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Amount
                </th>
                <th scope="col" className="px-5 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                  Payment Status
                </th>
              </tr>
            </thead>
            <tbody id="tx-table-body" className="divide-y divide-light-outline">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-6 text-center font-body text-body-sm text-light-on-surface-variant"
                  >
                    No transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                <tr
                  key={tx.id}
                  onClick={() => navigate(tx.targetRoute)}
                  className="hover:bg-light-surface-variant/60 transition-colors duration-state-change cursor-pointer"
                >
                  <td className="px-5 py-3.5 text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    <span className="font-label text-label-md">{tx.id}</span>
                  </td>
                  <td className="px-5 py-3.5 text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    <span className="font-body text-body-sm">{tx.date}</span>
                  </td>
                  <td className="px-5 py-3.5 text-light-on-surface whitespace-nowrap">
                    <span className="font-label text-label-lg">{tx.partyName}</span>
                  </td>
                  <td className="px-5 py-3.5 text-light-on-surface whitespace-nowrap">
                    <span className="font-body text-body-sm">{tx.txType}</span>
                  </td>
                  <td className="px-5 py-3.5 text-light-on-surface-variant whitespace-nowrap">
                    <span className="font-body text-body-sm">{tx.divisionLabel}</span>
                  </td>
                  <td className="px-5 py-3.5 text-right text-light-on-surface tabular-nums whitespace-nowrap">
                    <span className="font-label text-label-lg">{formatPKR(tx.amount)}</span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {tx.paymentStatus === 'Paid' ? (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container whitespace-nowrap"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green shrink-0" />
                        <span className="font-label text-label-md whitespace-nowrap">Paid</span>
                      </span>
                    ) : tx.paymentStatus === 'Partial' ? (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-95 text-light-on-tertiary-container whitespace-nowrap"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber shrink-0" />
                        <span className="font-label text-label-md whitespace-nowrap">Partial</span>
                      </span>
                    ) : (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-95 text-error-30 whitespace-nowrap"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-error shrink-0" />
                        <span className="font-label text-label-md whitespace-nowrap">Unpaid</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section G: Outstanding Payments */}
      <section
        aria-label="Outstanding Payments"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
      >
        {/* Customer Outstanding */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md overflow-hidden flex flex-col">
          <header className="px-5 py-4 border-b border-light-outline flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Customer Outstanding
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Top receivable khata balances
              </p>
            </div>
            <span className="font-headline text-headline-sm text-light-primary tabular-nums whitespace-nowrap shrink-0">
              {formatPKR(kpis.customerReceivables)}
            </span>
          </header>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Customer Name
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Total Balance
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Last Transaction
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {topCustomers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center font-body text-body-sm text-light-on-surface-variant"
                    >
                      No outstanding customer balances.
                    </td>
                  </tr>
                ) : (
                  topCustomers.map((c) => (
                  <tr
                    key={c.code}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                  >
                    <td className="px-4 py-3.5 text-light-on-surface whitespace-nowrap">
                      <span className="font-label text-label-lg">{c.name}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-light-primary tabular-nums whitespace-nowrap">
                      <span className="font-label text-label-lg">
                        {formatPKR(c.storeBalance + c.aaratBalance)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      <span className="font-body text-body-sm">{c.lastTx}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link
                        to={`/customers-khata/${c.code}`}
                        className="text-light-primary hover:underline font-label text-label-md whitespace-nowrap"
                      >
                        View Khata
                      </Link>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* Farmer & Supplier Outstanding */}
        <article className="h-full bg-light-surface border border-light-outline rounded-md overflow-hidden flex flex-col">
          <header className="px-5 py-4 border-b border-light-outline flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Farmer &amp; Supplier Outstanding
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Payable balances across suppliers &amp; farmers
              </p>
            </div>
            <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums whitespace-nowrap shrink-0">
              {formatPKR(kpis.supplierPayables + aaratSummary.farmerOutstanding)}
            </span>
          </header>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Party Name
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Total Balance
                  </th>
                  <th scope="col" className="px-4 py-3 text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Account Type
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-light-on-surface-variant font-label text-label-md whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {payableParties.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center font-body text-body-sm text-light-on-surface-variant"
                    >
                      No outstanding supplier or farmer payables.
                    </td>
                  </tr>
                ) : (
                  payableParties.map((p) => (
                  <tr
                    key={`${p.type}-${p.name}`}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                  >
                    <td className="px-4 py-3.5 text-light-on-surface whitespace-nowrap">
                      <span className="font-label text-label-lg">{p.name}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-tertiary-40 tabular-nums whitespace-nowrap">
                      <span className="font-label text-label-lg">{formatPKR(p.balance)}</span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {p.type === 'Supplier' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                          Supplier
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 font-label text-label-md text-light-on-tertiary-container whitespace-nowrap">
                          Farmer
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link
                        to={p.to}
                        className="text-light-primary hover:underline font-label text-label-md whitespace-nowrap"
                      >
                        View Khata
                      </Link>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </>
  );
};
