import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { purchaseService } from '@/services/purchaseService';
import { khataService } from '@/services/khataService';
import { stockService } from '@/services/stockService';
import { PaymentMethod } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { ThermalPurchaseReceipt } from '@/components/print/ThermalPurchaseReceipt';

export const PurchaseDetailsPage: React.FC = () => {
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
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: purchase } = useQuery({
    queryKey: ['purchase', id],
    queryFn: () => (id ? purchaseService.getById(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });

  const { data: supplier } = useQuery({
    queryKey: ['supplier', purchase?.supplierCode],
    queryFn: () =>
      purchase?.supplierCode
        ? khataService.getSupplier(purchase.supplierCode)
        : Promise.resolve(undefined),
    enabled: Boolean(purchase?.supplierCode),
  });

  const { data: allMovements = [] } = useQuery({
    queryKey: ['stock-movements'],
    queryFn: () => stockService.listMovements(),
    enabled: Boolean(purchase),
  });

  useEffect(() => {
    if (openPayOnMount && purchase && purchase.totalAmount - purchase.paidAmount > 0) {
      setPayAmount(String(purchase.totalAmount - purchase.paidAmount));
      setPayModalOpen(true);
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
        <p className="font-headline text-headline-md text-light-on-surface">Purchase record not found.</p>
        <Link to="/purchases" className="mt-3 inline-block text-light-primary hover:underline">
          Back to Purchases
        </Link>
      </div>
    );
  }

  const remaining = Math.max(0, purchase.totalAmount - purchase.paidAmount);
  const pct =
    purchase.totalAmount > 0
      ? Math.min(100, Math.round((purchase.paidAmount / purchase.totalAmount) * 100))
      : 0;
  const payStatus =
    purchase.paidAmount === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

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
      await purchaseService.makePayment(purchase.id, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      setPayModalOpen(false);
      showToast('Supplier payment recorded against purchase!', 'success');
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record supplier payment');
    }
  };

  const handleReverse = async () => {
    try {
      await purchaseService.reverse(purchase.id);
      await queryClient.invalidateQueries();
      setReverseModalOpen(false);
      showToast('Purchase reversed and inventory deducted', 'success');
      navigate('/purchases');
    } catch (err) {
      setReverseModalOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to reverse purchase', 'error');
    }
  };

  return (
    <>
      <section aria-label="Purchase Header" className="flex flex-col gap-3">
        <div className="flex items-center no-print">
          <Link
            to="/purchases"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Purchases</span>
          </Link>
        </div>

        <div className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Purchase Details — {purchase.id}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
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
                Purchase Date: <strong className="font-label text-light-on-surface">{purchase.date}</strong>
              </span>
              <span className="text-light-outline-strong">•</span>
              <span className="font-body text-body-sm">
                Supplier: <strong className="font-label text-light-on-surface">{purchase.supplierName}</strong>
              </span>
              <span className="text-light-outline-strong">•</span>
              <span className="font-body text-body-sm">
                Supplier Invoice: <strong className="font-label text-light-on-surface">INV-ABC-1025</strong>
              </span>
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
              <span className="font-label text-label-lg">Print Purchase Receipt</span>
            </button>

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
                <div className="absolute right-0 mt-2 w-52 bg-light-surface border border-light-outline rounded-md shadow-sm py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setReceiptPrintOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    <span>Download / Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate(`/suppliers-khata/${purchase.supplierCode}`);
                    }}
                    className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">menu_book</span>
                    <span>View Supplier Khata</span>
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
                        <span>Cancel / Reverse Purchase</span>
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
        aria-label="Purchase Financial Overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Purchase
            </span>
            <span className="font-metric text-metric-lg text-light-primary tabular-nums">
              {formatPKR(purchase.totalAmount)}
            </span>
          </div>
          <div className="w-10 h-10 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Paid Amount
            </span>
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {formatPKR(purchase.paidAmount)}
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
          </div>
          <div className="w-10 h-10 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-center gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Payment Progress
            </span>
            <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
              {pct}% Paid
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-tertiary-95 overflow-hidden">
            <div className="h-full bg-agriculture-green rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {formatPKR(remaining)} remaining
          </span>
        </article>
      </section>

      {/* Supplier Information & Account Impact */}
      <section
        aria-label="Supplier Information and Account Impact"
        className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
      >
        <article className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between gap-4 border-b border-light-outline pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Supplier Information
              </h2>
              <Link
                to={`/suppliers-khata/${purchase.supplierCode}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 no-print"
              >
                <span className="material-symbols-outlined text-[16px]">menu_book</span>
                <span className="font-label text-label-md">View Supplier Khata</span>
              </Link>
            </header>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Supplier Name
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface">
                  {purchase.supplierName}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Contact Person
                </dt>
                <dd className="font-body text-body-md text-light-on-surface">
                  {supplier?.contactPerson || 'Muhammad Ahmed'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Phone</dt>
                <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                  {purchase.supplierPhone}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Account Reference
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface">
                  {purchase.supplierCode}
                </dd>
              </div>
              <div className="sm:col-span-2 flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Address</dt>
                <dd className="font-body text-body-md text-light-on-surface">
                  {supplier?.address || 'Gujranwala, Punjab'}
                </dd>
              </div>
            </dl>
          </div>
        </article>

        <article className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between gap-4 border-b border-light-outline pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Supplier Account Impact
              </h2>
              <span className="material-symbols-outlined text-[20px] text-light-primary">
                account_balance
              </span>
            </header>
            <dl className="divide-y divide-light-outline">
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Supplier &amp; Reference
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface">
                  {purchase.supplierName} • {purchase.id}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Purchase Amount
                </dt>
                <dd className="font-label text-label-lg text-light-on-surface tabular-nums">
                  {formatPKR(purchase.totalAmount)}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Payments Recorded
                </dt>
                <dd className="font-label text-label-lg text-light-on-secondary-container tabular-nums">
                  {formatPKR(purchase.paidAmount)}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Outstanding Created
                </dt>
                <dd className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                  {formatPKR(remaining)}
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Reflected in supplier&apos;s running Khata balance.
            </p>
            <Link
              to={`/suppliers-khata/${purchase.supplierCode}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 whitespace-nowrap no-print"
            >
              <span className="font-label text-label-md">View Supplier Ledger Entry</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
        </article>
      </section>

      {/* Purchased Products */}
      <section
        aria-label="Purchased Products and Breakdown"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Purchased Products
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Complete breakdown of products included in this purchase.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {purchase.items.length} Products
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant">
                  Product
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant">
                  Category
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant">
                  Packing
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                  Quantity
                </th>
                <th className="px-5 py-3.5 font-label text-label-md text-light-on-surface-variant">
                  Unit
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                  Purchase Rate
                </th>
                <th className="px-5 py-3.5 text-right font-label text-label-md text-light-on-surface-variant">
                  Line Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {purchase.items.map((item) => (
                <tr key={item.id} className="hover:bg-light-surface-variant/60 transition-colors duration-state-change">
                  <td className="px-5 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface">
                        {item.productName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {item.productCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                        item.category === 'Seeds'
                          ? 'bg-secondary-95 text-light-on-secondary-container'
                          : item.category === 'Fertilizers'
                            ? 'bg-primary-95 text-light-on-primary-container'
                            : 'bg-tertiary-95 text-light-on-tertiary-container'
                      }`}
                    >
                      {item.category}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-body text-body-md text-light-on-surface whitespace-nowrap">
                    {item.packing}
                  </td>
                  <td className="px-5 py-4 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                    {item.qty}
                  </td>
                  <td className="px-5 py-4 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                    {item.unit}
                  </td>
                  <td className="px-5 py-4 text-right font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    {formatPKR(item.rate)}
                  </td>
                  <td className="px-5 py-4 text-right font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                    {formatPKR(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-light-surface-variant border-t border-light-outline">
              <tr>
                <td colSpan={3} className="px-5 py-3.5 font-label text-label-lg text-light-on-surface">
                  Totals
                </td>
                <td
                  colSpan={3}
                  className="px-5 py-3.5 text-right font-body text-body-sm text-light-on-surface-variant"
                >
                  {purchase.items.reduce((s, i) => s + i.qty, 0)} Units
                </td>
                <td className="px-5 py-3.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {formatPKR(purchase.subtotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Right-Aligned Purchase Financial Breakdown */}
        <div className="p-5 border-t border-light-outline flex justify-end">
          <dl className="w-full max-w-sm flex flex-col gap-2">
            <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
              <dt>Subtotal</dt>
              <dd className="tabular-nums text-light-on-surface">{formatPKR(purchase.subtotal)}</dd>
            </div>
            <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
              <dt>Discount</dt>
              <dd className="tabular-nums">PKR 0</dd>
            </div>
            <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
              <dt>Additional Charges</dt>
              <dd className="tabular-nums">{formatPKR(purchase.otherCharges)}</dd>
            </div>
            <div className="pt-2 border-t border-light-outline flex justify-between font-headline text-headline-md text-light-on-surface">
              <dt>Grand Total</dt>
              <dd className="tabular-nums">{formatPKR(purchase.totalAmount)}</dd>
            </div>
            <div className="pt-2 border-t border-light-outline flex justify-between font-label text-label-lg text-light-on-secondary-container">
              <dt>Amount Paid</dt>
              <dd className="tabular-nums">{formatPKR(purchase.paidAmount)}</dd>
            </div>
            <div className="flex justify-between font-headline text-headline-md text-tertiary-40">
              <dt>Remaining Payable</dt>
              <dd className="tabular-nums">{formatPKR(remaining)}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Payment History */}
      <section
        aria-label="Payment History"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Payment History</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Track all payments made against this purchase.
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
                    No payments recorded yet.
                  </td>
                </tr>
              ) : (
                purchase.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-light-surface-variant/60 transition-colors duration-state-change">
                    <td className="px-5 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {p.date}
                    </td>
                    <td className="px-5 py-3.5 font-label text-label-lg text-light-on-surface whitespace-nowrap">
                      {p.reference}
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

      {/* Linked Stock Movements & Audit Info */}
      <section
        aria-label="Stock Movements and Audit Information"
        className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start"
      >
        {/* Left 2/3: Stock Movements */}
        <article className="xl:col-span-2 bg-light-surface border border-light-outline rounded-md overflow-hidden">
          <header className="px-5 py-4 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Stock Movements
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Products added to inventory through this purchase.
            </p>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Product
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Quantity Added
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Movement Reference
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Date
                  </th>
                  <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {purchase.items.map((item, idx) => {
                  const matchedMov = allMovements.find(
                    (m) => m.reference === purchase.id && m.productCode === item.productCode,
                  );
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-light-surface-variant/60 transition-colors duration-state-change"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {item.productName}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {item.productCode}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums whitespace-nowrap">
                        +{item.qty} {item.unit}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Link
                          to={`/stock/${item.productCode}`}
                          className="font-label text-label-lg text-light-primary hover:underline"
                        >
                          {matchedMov?.id || `MOV-${1025 + idx}`}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {purchase.date}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Link
                          to={`/stock/${item.productCode}`}
                          className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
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
                {purchase.date}, 10:30 AM
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Created By</dt>
              <dd className="font-body text-body-sm text-light-on-surface">Hamid Mahmood</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Last Updated</dt>
              <dd className="font-body text-body-sm text-light-on-surface text-right">
                {purchase.date}, 11:15 AM
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">Updated By</dt>
              <dd className="font-body text-body-sm text-light-on-surface">Admin</dd>
            </div>
          </dl>
        </aside>
      </section>

      {/* Make Supplier Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Make Supplier Payment"
        subtitle={`${purchase.supplierName} • Purchase ${purchase.id}`}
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
              Remaining Payable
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
                <option value="Cheque">Cheque</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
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
                placeholder="Optional reference..."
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
              placeholder="Any payment note..."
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
              Record Payment
            </button>
          </footer>
        </form>
      </Modal>

      {/* Reverse Purchase Modal */}
      <Modal
        open={reverseModalOpen}
        onClose={() => setReverseModalOpen(false)}
        title="Cancel / Reverse Purchase"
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
          Reversing <strong className="text-light-on-surface">{purchase.id}</strong> deducts
          received quantities from inventory and updates Supplier Khata.
        </p>
      </Modal>

      <PrintPreviewModal
        open={receiptPrintOpen}
        onClose={() => setReceiptPrintOpen(false)}
        title="Thermal Purchase Receipt (80mm)"
        subtitle={`${purchase.id} · ${purchase.supplierName}`}
        pageFormat="thermal"
      >
        <ThermalPurchaseReceipt
          purchase={purchase}
          supplier={supplier}
          recordedBy={user?.name}
        />
      </PrintPreviewModal>
    </>
  );
};
