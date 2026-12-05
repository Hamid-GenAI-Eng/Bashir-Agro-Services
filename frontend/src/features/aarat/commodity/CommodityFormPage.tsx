import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { formatNumber, formatPKR, todayIsoDate } from '@/lib/formatters';
import { Commodity } from '@/types/domain';
import { useToast } from '@/contexts/ToastContext';

export const CommodityFormPage: React.FC = () => {
  const { code: editCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const isEdit = Boolean(editCode);

  const { data: existing } = useQuery({
    queryKey: ['commodity', editCode],
    queryFn: () => (editCode ? aaratService.getCommodity(editCode) : Promise.resolve(undefined)),
    enabled: Boolean(editCode),
  });

  const [code, setCode] = useState('CMD-107');
  const [name, setName] = useState('');
  const [variety, setVariety] = useState('');
  const [category, setCategory] = useState<Commodity['category']>('Rice / Paddy');
  const [description, setDescription] = useState('');
  const [baseUnit, setBaseUnit] = useState<'KG' | 'Ton'>('KG');
  const [tradeUnit, setTradeUnit] = useState<'Mann' | 'KG' | 'Bag'>('Mann');
  const [kgPerMann, setKgPerMann] = useState('40');
  const [minAlertMann, setMinAlertMann] = useState('100');
  const [avgRate, setAvgRate] = useState('4200');
  const [refSaleRate, setRefSaleRate] = useState('4550');
  const [availMann, setAvailMann] = useState('150');
  const [openingDate, setOpeningDate] = useState(() => todayIsoDate());

  useEffect(() => {
    if (existing) {
      setCode(existing.code);
      setName(existing.name);
      setVariety(existing.variety);
      setCategory(existing.category);
      setDescription(existing.description || '');
      setKgPerMann(String(existing.kgPerMann));
      setAvailMann(String(existing.availMann));
      setMinAlertMann(String(existing.minAlertMann));
      setAvgRate(String(existing.avgRatePerMann));
      setRefSaleRate(String(existing.refSaleRatePerMann));
    }
  }, [existing]);

  const buyVal = Number(avgRate) || 0;
  const sellVal = Number(refSaleRate) || 0;
  const spreadDiff = sellVal - buyVal;
  const spreadPct = buyVal > 0 ? ((spreadDiff / buyVal) * 100).toFixed(1) : '0.0';
  const kgFactor = Math.max(1, Number(kgPerMann) || 40);
  const openQtyNum = Math.max(0, Number(availMann) || 0);
  const normalizedKg = Math.round(openQtyNum * kgFactor);

  const handleSave = async (andAnother: boolean) => {
    if (!name.trim()) {
      showToast('Please enter a commodity name', 'error');
      return;
    }
    await aaratService.saveCommodity({
      code: code.trim(),
      name: name.trim(),
      variety: variety.trim() || 'Standard Grade',
      category,
      kgPerMann: kgFactor,
      availMann: isEdit && existing ? existing.availMann : openQtyNum,
      minAlertMann: Math.max(0, Number(minAlertMann) || 0),
      avgRatePerMann: Math.max(0, buyVal),
      refSaleRatePerMann: Math.max(0, sellVal),
      description: description.trim() || undefined,
      status: 'Active',
    });
    await queryClient.invalidateQueries();
    if (andAnother) {
      showToast(`Saved "${name}"! Ready for next commodity.`, 'success');
      setCode(`CMD-${Math.floor(108 + Math.random() * 800)}`);
      setName('');
      setVariety('');
      setDescription('');
      setAvailMann('0');
    } else {
      showToast(`Commodity "${name}" saved to Commodity Stock!`, 'success');
      navigate('/aarat/commodities');
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-3">
          <Link
            to="/aarat/commodities"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 self-start transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Commodity Stock</span>
          </Link>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
                {isEdit ? 'Edit Commodity' : 'Add New Commodity'}
              </h1>
              {isEdit && (
                <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                  Editing · {code}
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEdit
                ? 'Update commodity name, conversion settings, or low-stock threshold without altering current stock.'
                : 'Register an Aarat commodity in the separate commodity stock pool.'}
            </p>
          </div>
        </div>
      </header>

      <form
        id="add-commodity-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(false);
        }}
        className="flex flex-col gap-6"
        noValidate
      >
        {/* Section A: Commodity Information */}
        <section
          aria-label="Commodity Information"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Commodity Information
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Create each commodity once so Aarat Purchases and Aarat Sales track stock
              automatically.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="cmd-name" className="font-label text-label-lg text-light-on-surface">
                Commodity Name <span className="text-error-30">*</span>
              </label>
              <input
                id="cmd-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Super Basmati Paddy"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cmd-code" className="font-label text-label-lg text-light-on-surface">
                Commodity Code <span className="text-error-30">*</span>
              </label>
              <input
                id="cmd-code"
                type="text"
                required
                readOnly={isEdit}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cmd-cat" className="font-label text-label-lg text-light-on-surface">
                Category
              </label>
              <select
                id="cmd-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as Commodity['category'])}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Rice / Paddy">Rice / Paddy</option>
                <option value="Grains">Grains</option>
                <option value="Oilseeds">Oilseeds</option>
                <option value="Fiber">Fiber</option>
                <option value="Pulses / Beans">Pulses</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="cmd-variety"
                className="font-label text-label-lg text-light-on-surface"
              >
                Grade / Variety
              </label>
              <input
                id="cmd-variety"
                type="text"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                placeholder="e.g. Milling Grade, Dry Grade A"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="cmd-desc" className="font-label text-label-lg text-light-on-surface">
                Description (Optional)
              </label>
              <textarea
                id="cmd-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Moisture tolerance, storage godown, or grading note..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>
        </section>

        {/* Section B: Units, Conversion & Thresholds */}
        <section
          aria-label="Units and Conversion"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Units, Conversion &amp; Thresholds
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Configure the base stock unit and local Mann conversion rule (Section 6.2).
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="base-unit" className="font-label text-label-lg text-light-on-surface">
                Base Stock Unit
              </label>
              <select
                id="base-unit"
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value as 'KG' | 'Ton')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="KG">KG</option>
                <option value="Ton">Ton</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="trade-unit"
                className="font-label text-label-lg text-light-on-surface"
              >
                Trading Unit
              </label>
              <select
                id="trade-unit"
                value={tradeUnit}
                onChange={(e) => setTradeUnit(e.target.value as 'Mann' | 'KG' | 'Bag')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Mann">Mann</option>
                <option value="KG">KG</option>
                <option value="Bag">100 KG Bag</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="kg-factor"
                className="font-label text-label-lg text-light-on-surface"
              >
                KG per Trading Unit
              </label>
              <input
                id="kg-factor"
                type="number"
                min={1}
                step={0.5}
                value={kgPerMann}
                onChange={(e) => setKgPerMann(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="min-stock"
                className="font-label text-label-lg text-light-on-surface"
              >
                Low-Stock Alert (Mann)
              </label>
              <input
                id="min-stock"
                type="number"
                min={0}
                value={minAlertMann}
                onChange={(e) => setMinAlertMann(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section C: Valuation & Reference Rates */}
        <section
          aria-label="Valuation and Rates"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Valuation &amp; Reference Rates
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Weighted average cost is recalculated automatically from posted farmer purchases.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              <span className="font-label text-label-md tabular-nums">
                Est. Spread: {formatPKR(spreadDiff)} ({spreadDiff >= 0 ? '+' : ''}
                {spreadPct}%)
              </span>
            </div>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="val-method"
                className="font-label text-label-lg text-light-on-surface"
              >
                Costing Method
              </label>
              <input
                id="val-method"
                type="text"
                value="Weighted Average Cost"
                readOnly
                className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md cursor-not-allowed"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ref-buy-rate"
                className="font-label text-label-lg text-light-on-surface"
              >
                Reference Purchase Rate (PKR/Mann)
              </label>
              <input
                id="ref-buy-rate"
                type="number"
                min={0}
                value={avgRate}
                onChange={(e) => setAvgRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ref-sell-rate"
                className="font-label text-label-lg text-light-on-surface"
              >
                Reference Sale Rate (PKR/Mann)
              </label>
              <input
                id="ref-sell-rate"
                type="number"
                min={0}
                value={refSaleRate}
                onChange={(e) => setRefSaleRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section D: Controlled Opening Stock (Add Mode) or Edit-Mode Audit Notice */}
        {!isEdit ? (
          <section
            aria-label="Opening Stock"
            className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
          >
            <header className="pb-3 border-b border-light-outline flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Opening Stock Movement
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Recorded as a separate opening-stock movement (OPEN-COM-*), never a fake purchase.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                Opening Movement
              </span>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="open-qty"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Opening Quantity (Mann)
                </label>
                <input
                  id="open-qty"
                  type="number"
                  min={0}
                  step={0.01}
                  value={availMann}
                  onChange={(e) => setAvailMann(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="open-kg" className="font-label text-label-lg text-light-on-surface">
                  Normalized Base Qty (KG)
                </label>
                <input
                  id="open-kg"
                  type="text"
                  value={`${formatNumber(normalizedKg)} KG`}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md tabular-nums cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="open-date"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Opening Stock Date
                </label>
                <input
                  id="open-date"
                  type="date"
                  value={openingDate}
                  onChange={(e) => setOpeningDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
                />
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-tertiary-95 border border-harvest-amber/40 rounded-md p-5 flex items-start gap-3">
            <span className="material-symbols-outlined text-[20px] text-tertiary-40 mt-0.5">
              lock
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-headline text-headline-sm text-light-on-tertiary-container">
                Stock Quantity Protected During Metadata Edit
              </span>
              <p className="font-body text-body-sm text-light-on-tertiary-container">
                Editing commodity details will not overwrite current available stock (
                {formatNumber(existing?.availMann ?? 0, 2)} Mann). Use{' '}
                <strong>Stock Adjustment</strong> from Commodity Stock to change quantities.
              </p>
            </div>
          </section>
        )}

        {/* Form Actions */}
        <footer className="flex flex-wrap items-center justify-end gap-3 pt-2 pb-6">
          <Link
            to="/aarat/commodities"
            className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant whitespace-nowrap font-label text-label-lg"
          >
            Cancel
          </Link>
          {!isEdit && (
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 whitespace-nowrap cursor-pointer font-label text-label-lg"
            >
              Save &amp; Add Another
            </button>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap cursor-pointer font-label text-label-lg"
          >
            Save Commodity
          </button>
        </footer>
      </form>
    </div>
  );
};
