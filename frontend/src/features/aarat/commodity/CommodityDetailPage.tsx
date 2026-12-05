import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR, todayIsoDate } from '@/lib/formatters';
import { stockAdjustmentSchema } from '@/lib/validators';
import { downloadCsv } from '@/lib/csvExport';
import { triggerBrowserPrint } from '@/lib/printUtils';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';

export const CommodityDetailPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const openAdjOnMount = Boolean((location.state as { openAdj?: boolean } | null)?.openAdj);
  const [moreOpen, setMoreOpen] = useState(false);
  const [adjOpen, setAdjOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  // Filters & Pagination for Commodity Movements
  const [refSearch, setRefSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [page, setPage] = useState(1);

  // Adjustment modal fields
  const [adjMode, setAdjMode] = useState<
    'Reduce Stock (−)' | 'Add Stock (+)' | 'Set Exact Quantity'
  >('Reduce Stock (−)');
  const [adjQty, setAdjQty] = useState('5');
  const [adjReason, setAdjReason] = useState('Moisture Shrinkage / Dryage');
  const [adjDate, setAdjDate] = useState(() => todayIsoDate());
  const [adjErr, setAdjErr] = useState<string | null>(null);

  const { data: commodity } = useQuery({
    queryKey: ['commodity', code],
    queryFn: () => (code ? aaratService.getCommodity(code) : Promise.resolve(undefined)),
    enabled: Boolean(code),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['commodity-movements', code],
    queryFn: () => aaratService.listCommodityMovements(code),
    enabled: Boolean(code),
  });

  useEffect(() => {
    if (openAdjOnMount) setAdjOpen(true);
  }, [openAdjOnMount]);

  useEffect(() => {
    if (!moreOpen) return;
    const onOut = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('click', onOut);
    return () => document.removeEventListener('click', onOut);
  }, [moreOpen]);

  const filteredMovements = useMemo(() => {
    const q = refSearch.trim().toLowerCase();
    return movements.filter((m) => {
      const okQ =
        !q ||
        m.reference.toLowerCase().includes(q) ||
        m.partyOrDescription.toLowerCase().includes(q);
      const okType = typeFilter === 'all' || m.type === typeFilter;
      const okDate =
        dateFilter === 'all' ||
        (dateFilter === 'dec' && m.date.toLowerCase().includes('dec')) ||
        (dateFilter === 'nov' && m.date.toLowerCase().includes('nov'));
      return okQ && okType && okDate;
    });
  }, [movements, refSearch, typeFilter, dateFilter]);

  const pageSize = 10;
  const pagedMovements = filteredMovements.slice((page - 1) * pageSize, page * pageSize);

  if (!commodity) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md text-light-on-surface">
          Commodity record not found.
        </p>
        <Link
          to="/aarat/commodities"
          className="mt-3 inline-block text-light-primary hover:underline"
        >
          Back to Commodity Stock
        </Link>
      </div>
    );
  }

  const availKg = Math.round(commodity.availMann * commodity.kgPerMann);
  const stockValue = commodity.availMann * commodity.avgRatePerMann;
  const ratePerKg = commodity.avgRatePerMann / commodity.kgPerMann;
  const spread = commodity.refSaleRatePerMann - commodity.avgRatePerMann;
  const statusLabel =
    commodity.availMann <= 0
      ? 'Out of Stock'
      : commodity.availMann < commodity.minAlertMann
        ? 'Low Stock'
        : 'In Stock';

  const openTotal = movements
    .filter((m) => m.type === 'Opening')
    .reduce((s, m) => s + m.qtyChangeMann, 0);
  const inTotal = movements
    .filter((m) => m.type === 'Aarat Purchase')
    .reduce((s, m) => s + m.qtyChangeMann, 0);
  const outTotal = Math.abs(
    movements.filter((m) => m.type === 'Aarat Sale').reduce((s, m) => s + m.qtyChangeMann, 0),
  );
  const adjTotal = movements
    .filter((m) => m.type === 'Adjustment')
    .reduce((s, m) => s + m.qtyChangeMann, 0);

  const scaleMax = Math.max(commodity.availMann, commodity.minAlertMann * 2, 100);
  const stockBarPct = Math.min(100, Math.round((commodity.availMann / scaleMax) * 100));
  const minMarkerPct = Math.min(
    95,
    Math.max(5, Math.round((commodity.minAlertMann / scaleMax) * 100)),
  );

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjErr(null);
    const parsed = stockAdjustmentSchema.safeParse({
      type: adjMode,
      quantity: adjQty,
      reason: adjReason,
    });
    if (!parsed.success) {
      setAdjErr(parsed.error.issues[0]?.message || 'Invalid adjustment');
      return;
    }
    await aaratService.adjustCommodity(
      commodity.code,
      parsed.data.type,
      parsed.data.quantity,
      parsed.data.reason,
    );
    await queryClient.invalidateQueries();
    setAdjOpen(false);
    showToast('Commodity stock adjustment saved to ledger', 'success');
  };

  const handleExportCsv = () => {
    downloadCsv(
      `commodity_movements_${commodity.code}.csv`,
      ['Date', 'Reference', 'Movement Type', 'Party / Reason', 'Qty Change (Mann)', 'Balance (Mann)'],
      movements.map((m) => [
        m.date,
        m.reference,
        m.type,
        m.partyOrDescription,
        m.qtyChangeMann,
        m.balanceAfterMann,
      ]),
    );
    showToast(`Exported commodity_movements_${commodity.code}.csv`, 'success');
  };

  return (
    <>
      {/* Commodity Identity Header */}
      <section aria-label="Commodity Identity Header" className="flex flex-col gap-3">
        <div className="flex items-center no-print">
          <Link
            to="/aarat/commodities"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Commodity Stock</span>
          </Link>
        </div>

        <div className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-md bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">grain</span>
            </div>
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  {commodity.name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap font-label text-label-md ${
                    statusLabel === 'In Stock'
                      ? 'bg-secondary-95 text-light-on-secondary-container'
                      : statusLabel === 'Low Stock'
                        ? 'bg-tertiary-95 text-light-on-tertiary-container'
                        : 'bg-error-95 text-error-30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      statusLabel === 'In Stock'
                        ? 'bg-agriculture-green'
                        : statusLabel === 'Low Stock'
                          ? 'bg-harvest-amber'
                          : 'bg-error'
                    }`}
                  />
                  <span>{statusLabel}</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md whitespace-nowrap">
                  Weighted Avg
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-light-on-surface-variant">
                <span className="font-body text-body-sm">
                  Code: <strong className="font-label text-light-on-surface">{commodity.code}</strong>
                </span>
                <span className="text-light-outline-strong">•</span>
                <span className="font-body text-body-sm">
                  Variety:{' '}
                  <strong className="font-label text-light-on-surface">{commodity.variety}</strong>
                </span>
                <span className="text-light-outline-strong">•</span>
                <span className="font-body text-body-sm">
                  Category:{' '}
                  <strong className="font-label text-light-on-surface">{commodity.category}</strong>
                </span>
                <span className="text-light-outline-strong">•</span>
                <span className="font-body text-body-sm">
                  Conversion:{' '}
                  <strong className="font-label text-light-on-surface">
                    1 Mann = {commodity.kgPerMann} KG
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <Link
              to={`/aarat/commodities/${commodity.code}/edit`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                edit
              </span>
              <span className="font-label text-label-lg">Edit Commodity</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setAdjErr(null);
                setAdjOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">tune</span>
              <span className="font-label text-label-lg">Stock Adjustment</span>
            </button>

            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-label="More Actions"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">more_vert</span>
              </button>
              {moreOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-light-surface border border-light-outline rounded-md shadow-sm py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      triggerBrowserPrint();
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">print</span>
                    <span>Print Commodity Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      handleExportCsv();
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    <span>Export Movements (CSV)</span>
                  </button>
                  <div className="my-1 border-t border-light-outline" />
                  <Link
                    to="/aarat/purchases/new"
                    onClick={() => setMoreOpen(false)}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-primary hover:bg-primary-99 flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px]">add_circle</span>
                    <span>Record Farmer Purchase</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Commodity Overview Cards */}
      <section
        aria-label="Commodity Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-primary/40 rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Available Stock
            </span>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatNumber(commodity.availMann, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {formatNumber(availKg)} KG normalized net weight
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">inventory_2</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Farmer Purchases In
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              +{formatNumber(inTotal, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Posted Aarat procurements
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">south_west</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Aarat Sales Out
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatNumber(outTotal, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Posted buyer dispatches
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">north_east</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-5 flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-lg text-light-on-surface-variant">
              Estimated Stock Value
            </span>
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {formatPKR(stockValue)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              @ {formatPKR(commodity.avgRatePerMann)} / Mann avg
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">payments</span>
          </div>
        </article>
      </section>

      {/* Commodity Information & Stock Level */}
      <section
        aria-label="Commodity Information and Stock Level"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
      >
        <article className="lg:col-span-2 bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5">
          <header className="flex items-center justify-between gap-4 border-b border-light-outline pb-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Commodity Information &amp; Valuation
            </h2>
            <Link
              to={`/aarat/commodities/${commodity.code}/edit`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 no-print"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              <span className="font-label text-label-md">Edit Commodity</span>
            </Link>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <dl className="flex flex-col gap-3">
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Commodity Name
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {commodity.name}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Commodity Code
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {commodity.code}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">Category</dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {commodity.category}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Grade / Variety
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  {commodity.variety}
                </dd>
              </div>
            </dl>

            <dl className="flex flex-col gap-3">
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">Base Unit</dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  Kilogram (KG)
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Conversion Rule
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface text-right">
                  1 Mann = {commodity.kgPerMann} KG
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-light-outline">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Min Stock Alert
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface tabular-nums text-right">
                  {formatNumber(commodity.minAlertMann, 2)} Mann
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Commodity Status
                </dt>
                <dd className="text-right">
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                    {commodity.status}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          {/* Valuation & Pool Formula Strip */}
          <div className="bg-light-surface-variant border border-light-outline rounded p-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Weighted Avg Purchase Rate
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {formatPKR(commodity.avgRatePerMann)} / Mann
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  PKR {formatNumber(ratePerKg, 2)} / KG
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Reference Sale Rate
                </span>
                <span className="font-headline text-headline-sm text-light-primary tabular-nums">
                  {formatPKR(commodity.refSaleRatePerMann)} / Mann
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Indicative Trading Spread
                </span>
                <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                  {formatPKR(spread)} / Mann
                </span>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant border-t border-light-outline pt-2.5">
              Pool Reconciliation: Opening (<strong>{formatNumber(openTotal, 2)}</strong>) +
              Farmer Purchases (<strong>{formatNumber(inTotal, 2)}</strong>) − Aarat Sales (
              <strong>{formatNumber(outTotal, 2)}</strong>) + Adjustments (
              <strong>
                {adjTotal >= 0
                  ? formatNumber(adjTotal, 2)
                  : `−${formatNumber(Math.abs(adjTotal), 2)}`}
              </strong>
              ) = <strong className="text-light-on-surface">{formatNumber(commodity.availMann, 2)} Mann</strong>
            </p>
          </div>
        </article>

        {/* Right 1/3: Stock Status & Threshold */}
        <article className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline pb-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Stock Status
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap font-label text-label-md ${
                  statusLabel === 'In Stock'
                    ? 'bg-secondary-95 text-light-on-secondary-container'
                    : statusLabel === 'Low Stock'
                      ? 'bg-tertiary-95 text-light-on-tertiary-container'
                      : 'bg-error-95 text-error-30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    statusLabel === 'In Stock'
                      ? 'bg-agriculture-green'
                      : statusLabel === 'Low Stock'
                        ? 'bg-harvest-amber'
                        : 'bg-error'
                  }`}
                />
                <span>{statusLabel}</span>
              </span>
            </header>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Current Stock
                </span>
                <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                  {formatNumber(commodity.availMann, 2)} Mann
                </span>
              </div>
              <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Minimum Alert
                </span>
                <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
                  {formatNumber(commodity.minAlertMann, 2)} Mann
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="relative h-3 w-full rounded-full bg-light-surface-variant border border-light-outline overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    statusLabel === 'Out of Stock'
                      ? 'bg-error'
                      : statusLabel === 'Low Stock'
                        ? 'bg-harvest-amber'
                        : 'bg-agriculture-green'
                  }`}
                  style={{ width: `${stockBarPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-deep-forest-navy"
                  style={{ left: `${minMarkerPct}%` }}
                  title={`Minimum Alert Level: ${commodity.minAlertMann} Mann`}
                />
              </div>
              <div className="flex items-center justify-between text-light-on-surface-variant">
                <span className="font-label text-label-sm">0 Mann</span>
                <span className="font-label text-label-sm text-light-on-surface">
                  Min Marker: {formatNumber(commodity.minAlertMann, 2)} Mann
                </span>
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded border flex items-start gap-2.5 ${
              statusLabel === 'In Stock'
                ? 'bg-secondary-95/50 border-agriculture-green/30 text-light-on-secondary-container'
                : statusLabel === 'Low Stock'
                  ? 'bg-tertiary-95 border-harvest-amber/40 text-light-on-tertiary-container'
                  : 'bg-error-95 border-error/30 text-error-30'
            }`}
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
              {statusLabel === 'In Stock'
                ? 'check_circle'
                : statusLabel === 'Low Stock'
                  ? 'warning'
                  : 'error'}
            </span>
            <p className="font-body text-body-sm text-pretty">
              {statusLabel === 'In Stock'
                ? 'Commodity pool is healthy and above minimum alert threshold.'
                : statusLabel === 'Low Stock'
                  ? 'Commodity stock is below the configured threshold. Record farmer purchases to replenish.'
                  : 'Commodity pool is empty. Record new farmer arrivals or stock adjustment.'}
            </p>
          </div>
        </article>
      </section>

      {/* Commodity Movement History + Recent Activity */}
      <section
        aria-label="Commodity Movement History and Recent Activity"
        className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start"
      >
        {/* Left 3/4: Movement Table */}
        <div className="xl:col-span-3 flex flex-col gap-4">
          <article className="bg-light-surface border border-light-outline rounded-md overflow-hidden">
            <header className="px-5 py-4 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Commodity Stock Movements
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Complete ledger of Aarat purchases in, wholesale sales out, opening stock, and
                  adjustments.
                </p>
              </div>
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {filteredMovements.length} movements
              </span>
            </header>

            <div className="p-4 border-b border-light-outline bg-light-surface-variant/40 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  search
                </span>
                <input
                  type="search"
                  value={refSearch}
                  onChange={(e) => {
                    setRefSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search reference or party..."
                  className="w-full pl-9 pr-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm"
                />
              </div>

              <select
                aria-label="Filter movement type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md"
              >
                <option value="all">All Types</option>
                <option value="Aarat Purchase">Farmer Purchases In</option>
                <option value="Aarat Sale">Aarat Sales Out</option>
                <option value="Adjustment">Adjustments</option>
                <option value="Opening">Opening Stock</option>
              </select>

              <select
                aria-label="Filter movement month"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md"
              >
                <option value="all">All Dates</option>
                <option value="dec">Dec 2026</option>
                <option value="nov">Nov 2026</option>
              </select>

              {(refSearch || typeFilter !== 'all' || dateFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setRefSearch('');
                    setTypeFilter('all');
                    setDateFilter('all');
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-variant border-b border-light-outline">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Date
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Reference
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Movement Type
                    </th>
                    <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Party / Reason
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Qty Change
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                      Balance After
                    </th>
                    <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline">
                  {pagedMovements.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-8 text-center font-body text-body-md text-light-on-surface-variant"
                      >
                        No commodity stock movements match the active filters.
                      </td>
                    </tr>
                  ) : (
                    pagedMovements.map((m) => (
                      <tr
                        key={m.id}
                        className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                      >
                        <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                          {m.date}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="font-label text-label-lg text-light-primary">
                            {m.reference}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                              m.type === 'Aarat Purchase'
                                ? 'bg-secondary-95 text-light-on-secondary-container'
                                : m.type === 'Aarat Sale'
                                  ? 'bg-tertiary-95 text-light-on-tertiary-container'
                                  : 'bg-primary-95 text-light-on-primary-container'
                            }`}
                          >
                            {m.type === 'Opening' ? 'Opening Stock' : m.type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-body text-body-md text-light-on-surface whitespace-nowrap">
                          {m.partyOrDescription}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-label text-label-lg tabular-nums whitespace-nowrap ${
                            m.qtyChangeMann >= 0
                              ? 'text-light-on-secondary-container'
                              : 'text-error-30'
                          }`}
                        >
                          {m.qtyChangeMann >= 0
                            ? `+${formatNumber(m.qtyChangeMann, 2)}`
                            : `−${formatNumber(Math.abs(m.qtyChangeMann), 2)}`}{' '}
                          Mann
                        </td>
                        <td className="px-4 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                          {formatNumber(m.balanceAfterMann, 2)} Mann
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => {
                              if (m.reference.startsWith('ARP-')) {
                                navigate(`/aarat/purchases/${m.reference}`);
                              } else if (m.reference.startsWith('AAR-')) {
                                navigate(`/aarat/sales/${m.reference}`);
                              } else {
                                showToast(
                                  `${m.type} (${m.reference}): ${m.partyOrDescription}`,
                                  'info',
                                );
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              totalItems={filteredMovements.length}
              pageSize={pageSize}
              currentPage={page}
              onPageChange={setPage}
              itemLabel="movements"
            />
          </article>
        </div>

        {/* Right 1/4: Recent Activity */}
        <aside
          aria-label="Recent Activity"
          className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3.5 flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Recent Activity
            </h2>
            <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
              history
            </span>
          </header>

          <ul className="flex flex-col gap-4">
            {movements.slice(0, 5).map((m) => (
              <li key={m.id} className="flex items-start gap-3">
                <span
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    m.qtyChangeMann > 0
                      ? 'bg-agriculture-green'
                      : m.qtyChangeMann < 0
                        ? 'bg-harvest-amber'
                        : 'bg-light-primary'
                  }`}
                />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-body text-body-sm text-light-on-surface">
                    {m.type} —{' '}
                    {m.qtyChangeMann >= 0
                      ? `+${formatNumber(m.qtyChangeMann, 2)} Mann added`
                      : `${formatNumber(Math.abs(m.qtyChangeMann), 2)} Mann deducted`}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {m.date} • {m.reference}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      {/* Stock Adjustment Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Adjust Commodity Stock"
        subtitle={`${commodity.name} (${commodity.code})`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAdjustSubmit} className="flex flex-col gap-4">
          {adjErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {adjErr}
            </div>
          )}
          <div>
            <label
              htmlFor="adj-cmd"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Commodity
            </label>
            <input
              id="adj-cmd"
              type="text"
              readOnly
              value={`${commodity.name} (${commodity.code})`}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-body text-body-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="adj-dir"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Direction
              </label>
              <select
                id="adj-dir"
                value={adjMode}
                onChange={(e) =>
                  setAdjMode(
                    e.target.value as 'Reduce Stock (−)' | 'Add Stock (+)' | 'Set Exact Quantity',
                  )
                }
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Reduce Stock (−)">Decrease (−)</option>
                <option value="Add Stock (+)">Increase (+)</option>
                <option value="Set Exact Quantity">Set Exact Quantity</option>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="adj-reason"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Reason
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
            <div>
              <label
                htmlFor="adj-date"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Date
              </label>
              <input
                id="adj-date"
                type="date"
                value={adjDate}
                onChange={(e) => setAdjDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          <footer className="pt-3 border-t border-light-outline flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAdjOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              Save Adjustment
            </button>
          </footer>
        </form>
      </Modal>
    </>
  );
};
