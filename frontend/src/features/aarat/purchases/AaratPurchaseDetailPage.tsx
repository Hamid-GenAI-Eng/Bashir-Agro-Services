import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { PaymentMethod } from '@/types/domain';
import { formatNumber, formatPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { ThermalAaratPurchaseReceipt } from '@/components/print/ThermalAaratPurchaseReceipt';

export const AaratPurchaseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();

  const openPayOnMount = Boolean((location.state as { openPay?: boolean } | null)?.openPay);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [reverseModalOpen, setReverseModalOpen] = useState(false);
  const [receiptPrintOpen, setReceiptPrintOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => todayIsoDate());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: purchase } = useQuery({
    queryKey: ['aarat-purchase', id],
    queryFn: () => (id ? aaratService.getPurchase(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });

  const { data: farmer } = useQuery({
    queryKey: ['farmer', purchase?.farmerCode],
    queryFn: () =>
      purchase?.farmerCode
        ? aaratService.getFarmer(purchase.farmerCode)
        : Promise.resolve(undefined),
    enabled: Boolean(purchase?.farmerCode),
  });

  const { data: commodityMovements = [] } = useQuery({
    queryKey: ['commodity-movements', purchase?.commodityCode],
    queryFn: () => aaratService.listCommodityMovements(purchase?.commodityCode),
    enabled: Boolean(purchase?.commodityCode),
  });

  useEffect(() => {
    if (openPayOnMount && purchase) {
      const ded = purchase.deductions.reduce((s, d) => s + d.amount, 0);
      const net = Math.max(0, purchase.grossAmount - ded);
      const rem = Math.max(0, net - purchase.paidAmount);
      if (rem > 0 && purchase.status !== 'Reversed') {
        setPayAmount(String(rem));
        setPayModalOpen(true);
      }
    }
  }, [openPayOnMount, purchase]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('click', onOutside);
    return () => document.removeEventListener('click', onOutside);
  }, [moreMenuOpen]);

  if (!purchase) {
    return (
      <div className="bg-light-surface border border-light-outline rounded-md p-8 text-center">
        <p className="font-headline text-headline-md text-light-on-surface">
          Aarat purchase record not found.
        </p>
        <Link to="/aarat/purchases" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Aarat Purchases
        </Link>
      </div>
    );
  }

  const dedTotal = purchase.deductions.reduce((s, d) => s + d.amount, 0);
  const netPayable = Math.max(0, purchase.grossAmount - dedTotal);
  const remaining = Math.max(0, netPayable - purchase.paidAmount);
  const pct =
    netPayable > 0 ? Math.min(100, Math.round((purchase.paidAmount / netPayable) * 100)) : 0;
  const payStatus =
    purchase.paidAmount === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

  const grossMann = purchase.grossWeightKg / 40;
  const tareMann = purchase.bardanaKg / 40;
  const netMann = purchase.netWeightKg / 40;

  const matchedMovement = commodityMovements.find((m) => m.reference === purchase.id);

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr(null);
    const parsed = paymentSchema(remaining).safeParse({
      amount: payAmount,
      date: payDate,
      method: payMethod,
      reference: payRef,
      notes: payNotes,
    });
    if (!parsed.success) {
      setPayErr(parsed.error.issues[0]?.message || 'Invalid payment');
      return;
    }
    try {
      await aaratService.makePurchasePayment(purchase.id, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference || 'Farmer settlement',
      });
      await queryClient.invalidateQueries();
      setPayModalOpen(false);
      setPayRef('');
      setPayNotes('');
      showToast(`Recorded farmer payment of ${formatPKR(parsed.data.amount)}`, 'success');
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record farmer payment');
    }
  };

  const handleReverse = async () => {
    try {
      await aaratService.reversePurchase(purchase.id);
      await queryClient.invalidateQueries();
      setReverseModalOpen(false);
      showToast('Aarat purchase reversed and commodity stock updated', 'success');
      navigate('/aarat/purchases');
    } catch (err) {
      setReverseModalOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to reverse Aarat purchase', 'error');
    }
  };

  return (
    <>
      {/* Header Section */}
      <section aria-label="Aarat Purchase Header" className="flex flex-col gap-3">
        <div className="flex items-center no-print">
          <Link
            to="/aarat/purchases"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Aarat Purchases</span>
          </Link>
        </div>

        <div className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Aarat Purchase — {purchase.id}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                  purchase.status === 'Posted'
                    ? 'bg-primary-95 text-light-on-primary-container'
                    : purchase.status === 'Draft'
                      ? 'bg-light-surface-variant border border-light-outline text-light-on-surface-variant'
                      : 'bg-error-95 text-error-30'
                }`}
              >
                {purchase.status}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full whitespace-nowrap font-label text-label-md ${
                  payStatus === 'Paid'
                    ? 'bg-secondary-95 text-light-on-secondary-container'
                    : payStatus === 'Partially Paid'
                      ? 'bg-tertiary-95 text-light-on-tertiary-container'
                      : 'bg-error-95 text-error-30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    payStatus === 'Paid'
                      ? 'bg-agriculture-green'
                      : payStatus === 'Partially Paid'
                        ? 'bg-harvest-amber'
                        : 'bg-error'
                  }`}
                />
                <span>{payStatus}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-light-on-surface-variant">
              <span className="font-body text-body-sm">
                Purchase Date:{' '}
                <strong className="font-label text-light-on-surface">{purchase.date}</strong>
              </span>
              <span className="text-light-outline-strong">•</span>
              <span className="font-body text-body-sm">
                Farmer:{' '}
                <strong className="font-label text-light-on-surface">{purchase.farmerName}</strong>
              </span>
              <span className="text-light-outline-strong">•</span>
              <span className="font-body text-body-sm">
                Commodity:{' '}
                <strong className="font-label text-light-on-surface">
                  {purchase.commodityName}
                </strong>
              </span>
              {purchase.vehicleRef && (
                <>
                  <span className="text-light-outline-strong">•</span>
                  <span className="font-body text-body-sm">
                    Vehicle:{' '}
                    <strong className="font-label text-light-on-surface">
                      {purchase.vehicleRef}
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setReceiptPrintOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                print
              </span>
              <span className="font-label text-label-lg">Print Farmer Receipt</span>
            </button>

            <Link
              to={`/aarat/purchases/${purchase.id}/edit`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface text-light-primary border border-light-outline hover:bg-primary-99 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
              <span className="font-label text-label-lg">Edit Purchase</span>
            </Link>

            {remaining > 0 && purchase.status !== 'Reversed' && (
              <button
                type="button"
                onClick={() => {
                  setPayAmount(String(remaining));
                  setPayErr(null);
                  setPayModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">payments</span>
                <span className="font-label text-label-lg">Make Payment</span>
              </button>
            )}

            <div ref={moreRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-label="More Actions"
                className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">more_vert</span>
              </button>
              {moreMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-light-surface border border-light-outline rounded-md shadow-sm py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setReceiptPrintOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    <span>Download Receipt PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate(`/aarat/farmers/${purchase.farmerCode}`);
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">agriculture</span>
                    <span>View Farmer Khata</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate(`/aarat/commodities/${purchase.commodityCode}`);
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">grain</span>
                    <span>View Commodity Stock</span>
                  </button>
                  {purchase.status === 'Posted' && (
                    <>
                      <div className="my-1 border-t border-light-outline" />
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setReverseModalOpen(true);
                        }}
                        className="w-full px-3.5 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">undo</span>
                        <span>Reverse Aarat Purchase</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Financial Overview */}
      <section
        aria-label="Aarat Purchase Financial Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Net Payable
            </span>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(netPayable)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Gross {formatPKR(purchase.grossAmount)} − Ded {formatPKR(dedTotal)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">scale</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Paid to Farmer
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(purchase.paidAmount)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {purchase.payments.length}{' '}
              {purchase.payments.length === 1 ? 'settlement recorded' : 'settlements recorded'}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">check_circle</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/60 rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Remaining Payable
            </span>
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(remaining)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Farmer Khata balance due
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-center gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Settlement Progress
            </span>
            <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
              {pct}% Paid
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-tertiary-95 overflow-hidden">
            <div className="h-full bg-agriculture-green rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {formatPKR(remaining)} remaining
          </span>
        </article>
      </section>

      {/* Farmer Information & Account Impact */}
      <section
        aria-label="Farmer Information and Account Impact"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
      >
        <article className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between gap-4 border-b border-light-outline pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Farmer Information
              </h2>
              <Link
                to={`/aarat/farmers/${purchase.farmerCode}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 no-print"
              >
                <span className="material-symbols-outlined text-[16px]">agriculture</span>
                <span className="font-label text-label-md">View Farmer Khata</span>
              </Link>
            </header>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Farmer Name
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface">
                  {purchase.farmerName}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Khata Account
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface tabular-nums">
                  KH-{purchase.farmerCode}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Phone</dt>
                <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                  {purchase.phone}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Vehicle / Bilti No.
                </dt>
                <dd className="font-body text-body-md text-light-on-surface">
                  {purchase.vehicleRef ? `Trolley #${purchase.vehicleRef}` : 'Mandi Arrival'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Village / Chak
                </dt>
                <dd className="font-body text-body-md text-light-on-surface">
                  {purchase.village}
                  {farmer?.tehsil ? `, ${farmer.tehsil}` : ''}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Lot / Mandi Slip
                </dt>
                <dd className="font-body text-body-md text-light-on-surface">
                  {purchase.lotRef || 'Standard Mandi Lot'}
                </dd>
              </div>
            </dl>
          </div>
        </article>

        <article className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between gap-4 border-b border-light-outline pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Atomic Stock &amp; Farmer Khata Impact
              </h2>
              <span className="material-symbols-outlined text-[20px] text-light-primary">
                account_balance
              </span>
            </header>
            <dl className="divide-y divide-light-outline">
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Commodity Stock Credited
                </dt>
                <dd className="font-label text-label-lg text-light-on-secondary-container tabular-nums">
                  +{formatNumber(netMann, 2)} Mann (+{formatNumber(purchase.netWeightKg)} KG)
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Gross Crop Value
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface tabular-nums">
                  {formatPKR(purchase.grossAmount)}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Less: Total Deductions
                </dt>
                <dd className="font-label text-label-lg text-error-30 tabular-nums">
                  − {formatPKR(dedTotal)}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Net Payable Credited to Khata
                </dt>
                <dd className="font-headline text-headline-sm text-light-primary tabular-nums">
                  {formatPKR(netPayable)}
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Reflected atomically in Commodity Pool &amp; Farmer Ledger.
            </p>
            <Link
              to={`/aarat/farmers/${purchase.farmerCode}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 whitespace-nowrap no-print"
            >
              <span className="font-label text-label-md">View Farmer Ledger Entry</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
        </article>
      </section>

      {/* Weight & Rate Calculation */}
      <section
        aria-label="Weight Calculation and Rate Verification"
        className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col gap-4"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline pb-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Weight, Unit Conversion &amp; Rate Calculation
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {purchase.commodityName} ({purchase.commodityCode}) • Agreed Rate:{' '}
              <strong className="text-light-on-surface">
                {formatPKR(purchase.ratePer40Kg)} / Mann
              </strong>
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
            Configured Unit: 1 Mann = 40 KG
          </span>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
          <div className="p-4 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Gross Weight
            </span>
            <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
              {formatNumber(grossMann, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {formatNumber(purchase.grossWeightKg)} KG
            </span>
          </div>

          <div className="p-4 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Tare Weight (Bags / Trolley)
            </span>
            <span className="font-metric text-metric-md text-light-on-surface-variant tabular-nums">
              − {formatNumber(tareMann, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {formatNumber(purchase.bardanaKg)} KG
            </span>
          </div>

          <div className="p-4 rounded bg-secondary-95/60 border border-agriculture-green/30 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-secondary-container">
              Net Weight (Stock In)
            </span>
            <span className="font-metric text-metric-md text-light-on-secondary-container tabular-nums">
              {formatNumber(netMann, 2)} Mann
            </span>
            <span className="font-body text-body-sm text-light-on-secondary-container tabular-nums">
              {formatNumber(purchase.netWeightKg)} KG
            </span>
          </div>
        </div>

        <div className="p-4 rounded bg-light-surface-variant border border-light-outline flex flex-wrap items-center justify-between gap-3">
          <span className="font-body text-body-md text-light-on-surface-variant">
            Formula Verification: {formatNumber(netMann, 2)} Mann ×{' '}
            {formatPKR(purchase.ratePer40Kg)} / Mann
          </span>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            Gross Amount = {formatPKR(purchase.grossAmount)}
          </span>
        </div>
      </section>

      {/* Itemized Deductions */}
      <section
        aria-label="Itemized Deductions"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Itemized Deductions
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Arhat commission, palledari, transport, and moisture adjustments applied.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {purchase.deductions.length} Deductions
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant">
                  Deduction Type
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant">
                  Description / Basis
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {purchase.deductions.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-5 py-4 text-center font-body text-body-sm text-light-on-surface-variant"
                  >
                    No deductions applied to this purchase.
                  </td>
                </tr>
              ) : (
                purchase.deductions.map((d) => (
                  <tr
                    key={d.id}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                  >
                    <td className="px-5 py-3.5 font-label text-label-lg text-light-on-surface">
                      {d.type}
                    </td>
                    <td className="px-5 py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {d.description || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right font-label text-label-lg text-error-30 tabular-nums">
                      − {formatPKR(d.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-light-surface-variant border-t border-light-outline">
              <tr>
                <td
                  colSpan={2}
                  className="px-5 py-3.5 font-headline text-headline-sm text-light-on-surface"
                >
                  Total Deductions
                </td>
                <td className="px-5 py-3.5 text-right font-headline text-headline-sm text-error-30 tabular-nums">
                  − {formatPKR(dedTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Farmer Payment History */}
      <section
        aria-label="Farmer Payment History"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Farmer Payment History
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Track all payments made against this Aarat purchase.
            </p>
          </div>
          {remaining > 0 && purchase.status !== 'Reversed' && (
            <button
              type="button"
              onClick={() => {
                setPayAmount(String(remaining));
                setPayErr(null);
                setPayModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap cursor-pointer no-print"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span className="font-label text-label-lg">Make Payment</span>
            </button>
          )}
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Payment Date
                </th>
                <th className="px-5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Payment Reference
                </th>
                <th className="px-5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Payment Method
                </th>
                <th className="px-5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Amount
                </th>
                <th className="px-5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Recorded By
                </th>
                <th className="px-5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {purchase.payments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-4 text-center font-body text-body-sm text-light-on-surface-variant"
                  >
                    No payments recorded yet for this Aarat purchase.
                  </td>
                </tr>
              ) : (
                purchase.payments.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                  >
                    <td className="px-5 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {p.date}
                    </td>
                    <td className="px-5 py-3.5 font-label text-label-lg text-light-on-surface whitespace-nowrap">
                      {p.reference || p.id}
                    </td>
                    <td className="px-5 py-3.5 font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {p.method}
                    </td>
                    <td className="px-5 py-3.5 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums whitespace-nowrap">
                      {formatPKR(p.amount)}
                    </td>
                    <td className="px-5 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {p.recordedBy}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => setReceiptPrintOpen(true)}
                        className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
                      >
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="px-5 py-3.5 border-t border-light-outline bg-light-surface-variant flex flex-wrap items-center justify-between gap-4">
          <span className="font-label text-label-lg text-light-on-secondary-container tabular-nums">
            Total Paid: {formatPKR(purchase.paidAmount)}
          </span>
          <span className="font-label text-label-lg text-tertiary-40 tabular-nums">
            Remaining Payable: {formatPKR(remaining)}
          </span>
        </footer>
      </section>

      {/* Linked Commodity Stock Movement & Audit Information */}
      <section
        aria-label="Commodity Stock Movements and Audit Information"
        className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start"
      >
        {/* Left 2/3: Linked Commodity Stock Movement */}
        <article className="xl:col-span-2 bg-light-surface border border-light-outline rounded-md overflow-hidden">
          <header className="px-5 py-4 border-b border-light-outline flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Linked Commodity Stock Movement
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Normalized net quantity credited directly into Commodity Stock.
              </p>
            </div>
            <Link
              to={`/aarat/commodities/${purchase.commodityCode}`}
              className="font-label text-label-md text-light-primary hover:underline no-print"
            >
              View Commodity Stock
            </Link>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Commodity
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Net Quantity In
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Movement Ref
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Posted Date
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap no-print">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                <tr className="hover:bg-light-surface-variant/60 transition-colors duration-state-change">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface">
                        {purchase.commodityName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {purchase.commodityCode} • {formatNumber(purchase.netWeightKg)} KG Net
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums whitespace-nowrap">
                    +{formatNumber(netMann, 2)} Mann
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Link
                      to={`/aarat/commodities/${purchase.commodityCode}`}
                      className="font-label text-label-lg text-light-primary hover:underline"
                    >
                      {matchedMovement?.id || `MOV-${purchase.id}`}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                    {purchase.date}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap no-print">
                    <Link
                      to={`/aarat/commodities/${purchase.commodityCode}`}
                      className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </article>

        {/* Right 1/3: Audit Information */}
        <aside className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col gap-4">
          <header className="border-b border-light-outline pb-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Audit Information
            </h2>
          </header>

          <dl className="flex flex-col gap-3">
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">
                Purchase Status
              </dt>
              <dd className="font-label text-label-lg text-light-on-surface">{purchase.status}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">
                Payment Status
              </dt>
              <dd className="font-label text-label-lg text-tertiary-40">{payStatus}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Created</dt>
              <dd className="font-body text-body-sm text-light-on-surface text-right">
                {purchase.date}, 10:15 AM
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Created By</dt>
              <dd className="font-body text-body-sm text-light-on-surface">Hamid Mahmood</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Last Updated</dt>
              <dd className="font-body text-body-sm text-light-on-surface text-right">
                {purchase.date}, 11:00 AM
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Updated By</dt>
              <dd className="font-body text-body-sm text-light-on-surface">Admin</dd>
            </div>
          </dl>
        </aside>
      </section>

      {/* Make Farmer Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Make Farmer Payment"
        subtitle={`${purchase.farmerName} • ${purchase.id}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handlePaySubmit} className="flex flex-col gap-4">
          {payErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {payErr}
            </div>
          )}
          <div className="p-3.5 rounded bg-tertiary-95 border border-harvest-amber/40 flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-tertiary-container">
              Remaining Farmer Payable
            </span>
            <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
              {formatPKR(remaining)}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                Payment Date
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                Payment Amount (PKR)
              </label>
              <input
                type="number"
                min={1}
                max={remaining}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                Payment Method
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                Payment Reference
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Optional receipt or bank ref..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div>
            <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Any settlement note..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <footer className="pt-3 border-t border-light-outline flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setPayModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              Save Payment
            </button>
          </footer>
        </form>
      </Modal>

      {/* Reverse Aarat Purchase Modal */}
      <Modal
        open={reverseModalOpen}
        onClose={() => setReverseModalOpen(false)}
        title="Reverse Aarat Purchase"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReverseModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleReverse}
              className="px-4 py-2 rounded bg-error text-white font-label text-label-md cursor-pointer"
            >
              Confirm Reverse
            </button>
          </>
        }
      >
        <p className="font-body text-body-md text-light-on-surface-variant">
          Reversing <strong className="text-light-on-surface">{purchase.id}</strong> deducts{' '}
          {formatNumber(netMann, 2)} Mann from {purchase.commodityName} Commodity Stock and
          reverses the Farmer Khata payable.
        </p>
      </Modal>

      <PrintPreviewModal
        open={receiptPrintOpen}
        onClose={() => setReceiptPrintOpen(false)}
        title="Thermal Aarat Purchase Receipt (80mm)"
        subtitle={`${purchase.id} · ${purchase.farmerName}`}
        pageFormat="thermal"
      >
        <ThermalAaratPurchaseReceipt
          purchase={purchase}
          farmer={farmer}
          recordedBy={user?.name}
        />
      </PrintPreviewModal>
    </>
  );
};
