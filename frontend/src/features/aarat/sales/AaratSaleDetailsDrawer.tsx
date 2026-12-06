import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { khataService } from '@/services/khataService';
import { PaymentMethod } from '@/types/domain';
import { formatNumber, formatPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { ThermalAaratSaleReceipt } from '@/components/print/ThermalAaratSaleReceipt';

interface AaratSaleDetailsDrawerProps {
  saleId: string | null;
  openPayInitially?: boolean;
  openPrintInitially?: boolean;
  onClose: () => void;
}

export const AaratSaleDetailsDrawer: React.FC<AaratSaleDetailsDrawerProps> = ({
  saleId,
  openPayInitially = false,
  openPrintInitially = false,
  onClose,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [moreOpen, setMoreOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [receiptPrintOpen, setReceiptPrintOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const [payAmt, setPayAmt] = useState('');
  const [payDate, setPayDate] = useState(() => todayIsoDate());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: sale } = useQuery({
    queryKey: ['aarat-sale', saleId],
    queryFn: () => (saleId ? aaratService.getSale(saleId) : Promise.resolve(undefined)),
    enabled: Boolean(saleId),
  });

  const { data: customer } = useQuery({
    queryKey: ['customer', sale?.customerCode],
    queryFn: () =>
      sale?.customerCode ? khataService.getCustomer(sale.customerCode) : Promise.resolve(undefined),
    enabled: Boolean(sale?.customerCode),
  });

  useEffect(() => {
    if (openPayInitially && sale) {
      const rem = Math.max(0, sale.totalAmount - sale.receivedAmount);
      if (rem > 0) {
        setPayAmt(String(rem));
        setPayOpen(true);
      }
    }
  }, [openPayInitially, sale]);

  useEffect(() => {
    if (openPrintInitially && sale) {
      setReceiptPrintOpen(true);
    }
  }, [openPrintInitially, sale]);

  useEffect(() => {
    if (!moreOpen) return;
    const onOut = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('click', onOut);
    return () => document.removeEventListener('click', onOut);
  }, [moreOpen]);

  if (!saleId || !sale) return null;

  const remaining = Math.max(0, sale.totalAmount - sale.receivedAmount);
  const payStatus =
    sale.receivedAmount === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';
  const grossSub = sale.totalAmount + sale.discount;
  const kgOut = Math.round(sale.qtyInMann * 40);

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr(null);
    const parsed = paymentSchema(remaining).safeParse({
      amount: payAmt,
      date: payDate,
      method: payMethod,
      reference: payRef,
    });
    if (!parsed.success) {
      setPayErr(parsed.error.issues[0]?.message || 'Invalid payment');
      return;
    }
    try {
      await aaratService.receiveSalePayment(sale.id, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference || 'Aarat collection',
      });
      await queryClient.invalidateQueries();
      setPayOpen(false);
      setPayRef('');
      showToast(`Recorded Aarat payment of ${formatPKR(parsed.data.amount)}`, 'success');
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record Aarat payment');
    }
  };

  const handleReverse = async () => {
    try {
      await aaratService.reverseSale(sale.id);
      await queryClient.invalidateQueries();
      setReverseOpen(false);
      showToast('Aarat sale reversed', 'success');
      onClose();
    } catch (err) {
      setReverseOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to reverse Aarat sale', 'error');
    }
  };

  return (
    <>
      <Drawer
        open={Boolean(saleId)}
        onClose={onClose}
        titleId="sale-drawer-title"
        widthClass="sm:w-[600px]"
        header={
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="sale-drawer-title"
                    className="font-headline text-headline-md text-light-on-surface"
                  >
                    Aarat Sale — {sale.id}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-md whitespace-nowrap ${
                      payStatus === 'Paid'
                        ? 'bg-secondary-95 text-light-on-secondary-container'
                        : payStatus === 'Partially Paid'
                          ? 'bg-tertiary-95 text-light-on-tertiary-container'
                          : 'bg-error-95 text-error-30'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        payStatus === 'Paid'
                          ? 'bg-agriculture-green'
                          : payStatus === 'Partially Paid'
                            ? 'bg-harvest-amber'
                            : 'bg-error'
                      }`}
                    />
                    <span>{payStatus}</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md whitespace-nowrap">
                    {sale.status}
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Date: {sale.date} • {sale.customerName} ({sale.customerCode})
                </span>
              </div>

              <button
                type="button"
                aria-label="Close drawer"
                onClick={onClose}
                className="w-8 h-8 rounded inline-flex items-center justify-center bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background shrink-0 cursor-pointer no-print"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap no-print">
              <button
                type="button"
                onClick={() => setReceiptPrintOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                  print
                </span>
                <span>Print Receipt</span>
              </button>
              <Link
                to={`/aarat/sales/${sale.id}/edit`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[16px]">edit</span>
                <span>Edit</span>
              </Link>
              <div ref={moreRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-md cursor-pointer"
                >
                  <span>More Actions</span>
                  <span className="material-symbols-outlined text-[16px]">expand_more</span>
                </button>
                {moreOpen && (
                  <div className="absolute left-0 mt-1.5 w-52 bg-light-surface border border-light-outline rounded-md shadow-sm py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        setReceiptPrintOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                        download
                      </span>
                      <span>Download Receipt PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(`/customers-khata/${sale.customerCode}`);
                      }}
                      className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                        groups
                      </span>
                      <span>View Customer Khata</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(`/aarat/commodities/${sale.commodityCode}`);
                      }}
                      className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                        grain
                      </span>
                      <span>View Commodity Stock</span>
                    </button>
                    {sale.status === 'Posted' && (
                      <>
                        <div className="my-1 border-t border-light-outline" />
                        <button
                          type="button"
                          onClick={() => {
                            setMoreOpen(false);
                            setReverseOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left font-body text-body-sm text-error-30 hover:bg-error-95 flex items-center gap-2 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">undo</span>
                          <span>Reverse Aarat Sale</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        }
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setReceiptPrintOpen(true)}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-lg cursor-pointer"
              >
                Print Receipt
              </button>
              {remaining > 0 && sale.status !== 'Reversed' && (
                <button
                  type="button"
                  onClick={() => {
                    setPayAmt(String(remaining));
                    setPayErr(null);
                    setPayOpen(true);
                  }}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
                >
                  Receive Payment
                </button>
              )}
            </div>
          </>
        }
      >
        {/* Financial Summary */}
        <section aria-label="Financial Summary" className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Net Sale Total
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {formatPKR(sale.totalAmount)}
            </span>
          </div>
          <div className="p-3.5 rounded bg-secondary-95/50 border border-agriculture-green/30 flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-secondary-container">
              Received
            </span>
            <span className="font-headline text-headline-md text-light-on-secondary-container tabular-nums">
              {formatPKR(sale.receivedAmount)}
            </span>
          </div>
          <div className="p-3.5 rounded bg-tertiary-95 border border-harvest-amber/40 flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-tertiary-container">
              Remaining
            </span>
            <span className="font-headline text-headline-md text-tertiary-40 tabular-nums">
              {formatPKR(remaining)}
            </span>
          </div>
        </section>

        {/* Customer & Division Khata Strip */}
        <section
          aria-label="Customer Details"
          className="p-4 rounded bg-light-surface-variant border border-light-outline flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Buyer / Customer (Aarat Division)
            </span>
            <span className="font-label text-label-lg text-light-on-surface">
              {sale.customerName}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {sale.customerPhone}
            </span>
          </div>
          <Link
            to={`/customers-khata/${sale.customerCode}`}
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md"
          >
            View Customer Khata
          </Link>
        </section>

        {/* Dispatched Commodity Items */}
        <section aria-label="Dispatched Commodity" className="flex flex-col gap-2.5">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            Commodity Quantity &amp; Amount
          </h3>
          <div className="border border-light-outline rounded overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-3.5 py-2.5 font-label text-label-md text-light-on-surface-variant">
                    Commodity
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Qty Out
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Rate
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                <tr>
                  <td className="px-3.5 py-3">
                    <div className="flex flex-col">
                      <span className="font-label text-label-md text-light-on-surface">
                        {sale.commodityName}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {formatNumber(kgOut)} KG (40 KG/Mann)
                      </span>
                    </div>
                  </td>
                  <td className="px-3.5 py-3 text-right font-label text-label-md text-light-on-surface tabular-nums">
                    {formatNumber(sale.qty, 2)} {sale.unit}
                  </td>
                  <td className="px-3.5 py-3 text-right font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {formatPKR(sale.ratePerUnit)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-headline text-headline-sm text-light-on-surface tabular-nums">
                    {formatPKR(sale.totalAmount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Amount Breakdown */}
        <section className="p-4 rounded border border-light-outline flex flex-col gap-2 text-body-sm">
          <div className="flex justify-between text-light-on-surface-variant">
            <span>Gross Commodity Subtotal</span>
            <span className="tabular-nums">{formatPKR(grossSub)}</span>
          </div>
          <div className="flex justify-between text-light-on-surface-variant">
            <span>Approved Deduction / Discount</span>
            <span className="tabular-nums">{formatPKR(sale.discount)}</span>
          </div>
          <div className="pt-2 border-t border-light-outline flex justify-between font-headline text-headline-sm text-light-on-surface">
            <span>Net Sale Total</span>
            <span className="tabular-nums">{formatPKR(sale.totalAmount)}</span>
          </div>
        </section>

        {/* Payment History */}
        <section aria-label="Payment Timeline" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Payment History
            </h3>
            {remaining > 0 && sale.status !== 'Reversed' && (
              <button
                type="button"
                onClick={() => {
                  setPayAmt(String(remaining));
                  setPayErr(null);
                  setPayOpen(true);
                }}
                className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer no-print"
              >
                + Receive Payment
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {sale.payments.length === 0 ? (
              <div className="p-3 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm text-light-on-surface-variant">
                No payments received yet for this Aarat sale.
              </div>
            ) : (
              sale.payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded bg-light-surface-variant border border-light-outline flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-light-on-surface">
                      {p.reference || p.id} · {p.method}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {p.date}
                    </span>
                  </div>
                  <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                    {formatPKR(p.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Stock & Ledger Impact */}
        <section className="p-4 rounded bg-primary-99 border border-light-primary/25 flex flex-col gap-2">
          <span className="font-label text-label-md text-light-on-primary-container">
            Commodity Stock &amp; Customer Khata Impact
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Deducted −{formatNumber(sale.qtyInMann, 2)} Mann (−{formatNumber(kgOut)} KG) from{' '}
            {sale.commodityName} stock and posted {formatPKR(sale.totalAmount)} Debit to Customer
            Khata (Aarat division).
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 no-print">
            <Link
              to={`/aarat/commodities/${sale.commodityCode}`}
              onClick={onClose}
              className="font-label text-label-md text-light-primary hover:underline"
            >
              View Commodity Stock Movement
            </Link>
            <span className="text-light-outline-strong">•</span>
            <Link
              to={`/customers-khata/${sale.customerCode}`}
              onClick={onClose}
              className="font-label text-label-md text-light-primary hover:underline"
            >
              View Customer Ledger Entry
            </Link>
          </div>
        </section>
      </Drawer>

      {/* Receive Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Receive Aarat Payment"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handlePaySubmit} className="flex flex-col gap-4">
          <div className="p-3 rounded bg-light-surface-variant border border-light-outline flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Remaining Receivable (Aarat)
            </span>
            <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
              {formatPKR(remaining)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rec-date"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Date
              </label>
              <input
                id="rec-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="rec-amount"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Amount (PKR)
              </label>
              <input
                id="rec-amount"
                type="number"
                min={1}
                max={remaining}
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-method"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Method
            </label>
            <select
              id="rec-method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="Easypaisa">Easypaisa</option>
              <option value="JazzCash">JazzCash</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="rec-ref"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Reference / Notes
            </label>
            <input
              id="rec-ref"
              type="text"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="Optional receipt reference..."
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>

          {payErr && <p className="font-body text-body-sm text-error-30">{payErr}</p>}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setPayOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Save Payment
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={reverseOpen}
        onClose={() => setReverseOpen(false)}
        title="Reverse Aarat Sale"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReverseOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline font-label text-label-md cursor-pointer"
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
          Reversing this Aarat sale restores the dispatched quantity to Commodity Stock and reverses
          the Aarat Customer Khata receivable.
        </p>
      </Modal>

      <PrintPreviewModal
        open={receiptPrintOpen}
        onClose={() => setReceiptPrintOpen(false)}
        title={`Aarat Sale Receipt — ${sale.id}`}
        subtitle="80mm thermal receipt formatted for ESC/POS & system thermal printers"
        pageFormat="thermal"
      >
        <ThermalAaratSaleReceipt
          sale={sale}
          customer={customer}
          recordedBy={user?.name}
        />
      </PrintPreviewModal>
    </>
  );
};
