import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { salesService } from '@/services/salesService';
import { khataService } from '@/services/khataService';
import { PaymentMethod, SaleRecord } from '@/types/domain';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { paymentSchema } from '@/lib/validators';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { PrintPreviewModal } from '@/components/print/PrintPreviewModal';
import { ThermalStoreSaleReceipt } from '@/components/print/ThermalStoreSaleReceipt';

interface SaleDetailsDrawerProps {
  saleId: string | null;
  openReceiveInitially?: boolean;
  openPrintInitially?: boolean;
  onClose: () => void;
}

export const SaleDetailsDrawer: React.FC<SaleDetailsDrawerProps> = ({
  saleId,
  openReceiveInitially = false,
  openPrintInitially = false,
  onClose,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [reverseModalOpen, setReverseModalOpen] = useState(false);
  const [receiptPrintOpen, setReceiptPrintOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  // Payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => todayIsoDate());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  const { data: sale } = useQuery({
    queryKey: ['sale', saleId],
    queryFn: () => (saleId ? salesService.getById(saleId) : Promise.resolve(undefined)),
    enabled: Boolean(saleId),
  });

  const { data: customer } = useQuery({
    queryKey: ['customer', sale?.customerCode],
    queryFn: () =>
      sale?.customerCode ? khataService.getCustomer(sale.customerCode) : Promise.resolve(undefined),
    enabled: Boolean(sale?.customerCode),
  });

  useEffect(() => {
    if (openReceiveInitially && sale && sale.totalAmount - sale.receivedAmount > 0) {
      setPayAmount(String(sale.totalAmount - sale.receivedAmount));
      setReceiveModalOpen(true);
    }
  }, [openReceiveInitially, sale]);

  useEffect(() => {
    if (openPrintInitially && sale) {
      setReceiptPrintOpen(true);
    }
  }, [openPrintInitially, sale]);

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

  if (!saleId || !sale) return null;

  const remaining = Math.max(0, sale.totalAmount - sale.receivedAmount);
  const pct =
    sale.totalAmount > 0 ? Math.min(100, Math.round((sale.receivedAmount / sale.totalAmount) * 100)) : 0;
  const payStatus =
    sale.receivedAmount === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

  const openReceiveModal = () => {
    setPayAmount(String(remaining));
    setPayErr(null);
    setReceiveModalOpen(true);
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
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
      setPayErr(parsed.error.issues[0]?.message || 'Invalid payment details');
      return;
    }
    try {
      await salesService.receivePayment(sale.id, {
        amount: parsed.data.amount,
        date: parsed.data.date,
        method: parsed.data.method,
        reference: parsed.data.reference,
        notes: parsed.data.notes,
      });
      await queryClient.invalidateQueries();
      setReceiveModalOpen(false);
      showToast(`Received ${formatPKR(parsed.data.amount)} payment!`, 'success');
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Unable to record sale payment');
    }
  };

  const handleConfirmReverse = async () => {
    try {
      await salesService.reverse(sale.id);
      await queryClient.invalidateQueries();
      setReverseModalOpen(false);
      showToast('Sale reversed and stock restored', 'success');
      onClose();
    } catch (err) {
      setReverseModalOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to reverse sale', 'error');
    }
  };

  const renderPayBadge = (s: SaleRecord) => {
    const rem = Math.max(0, s.totalAmount - s.receivedAmount);
    if (s.receivedAmount === 0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-95 text-error-30 font-label text-label-md whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-error" />
          <span>Unpaid</span>
        </span>
      );
    }
    if (rem === 0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
          <span>Paid</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-md whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-harvest-amber" />
        <span>Partially Paid</span>
      </span>
    );
  };

  return (
    <>
      <Drawer
        open={Boolean(saleId)}
        onClose={onClose}
        titleId="sale-drawer-title"
        header={
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="sale-drawer-title"
                    className="font-headline text-headline-md text-light-on-surface"
                  >
                    Sale Details — {sale.id}
                  </h2>
                  {renderPayBadge(sale)}
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md whitespace-nowrap">
                    {sale.status}
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Date: {sale.date} • {sale.customerName}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="w-8 h-8 rounded inline-flex items-center justify-center bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background shrink-0 cursor-pointer no-print"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 no-print">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReceiptPrintOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                    print
                  </span>
                  <span>Print Invoice</span>
                </button>

                <div ref={moreRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-md cursor-pointer"
                  >
                    <span>More Actions</span>
                    <span className="material-symbols-outlined text-[16px]">expand_more</span>
                  </button>

                  {moreMenuOpen && (
                    <div className="absolute left-0 mt-1.5 w-48 bg-light-surface border border-light-outline rounded-md shadow-sm py-1.5 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setReceiptPrintOpen(true);
                        }}
                        className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                          download
                        </span>
                        <span>Download Invoice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          navigate(`/customers-khata/${sale.customerCode}`);
                        }}
                        className="w-full px-3.5 py-2 text-left font-body text-body-sm text-light-on-surface hover:bg-light-surface-variant flex items-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-light-on-surface-variant">
                          groups
                        </span>
                        <span>View Customer Khata</span>
                      </button>
                      {sale.status === 'Posted' && (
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
                            <span>Reverse Sale</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        }
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-md cursor-pointer"
            >
              Close
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReceiptPrintOpen(true)}
                className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-background font-label text-label-md cursor-pointer"
              >
                Print Invoice
              </button>
              {remaining > 0 && sale.status !== 'Reversed' && (
                <button
                  type="button"
                  onClick={openReceiveModal}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md cursor-pointer"
                >
                  Receive Payment
                </button>
              )}
            </div>
          </>
        }
      >
        {/* Financial Summary */}
        <section aria-label="Financial Summary" className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Grand Total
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
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 flex flex-col gap-1.5">
              <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant">
                <span>Payment Progress</span>
                <span className="text-light-on-secondary-container">{pct}% received</span>
              </div>
              <div className="h-2 w-full rounded-full bg-tertiary-95 overflow-hidden">
                <div className="h-full bg-agriculture-green rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>
            {remaining > 0 && sale.status !== 'Reversed' && (
              <button
                type="button"
                onClick={openReceiveModal}
                className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-md whitespace-nowrap cursor-pointer shrink-0 no-print"
              >
                Receive Payment
              </button>
            )}
          </div>
        </section>

        {/* Customer Information */}
        <section
          aria-label="Customer Information"
          className="p-4 rounded border border-light-outline flex flex-col gap-3"
        >
          <header className="flex items-center justify-between gap-2 border-b border-light-outline pb-2.5">
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Customer Information
            </h3>
            <Link
              to={`/customers-khata/${sale.customerCode}`}
              className="font-label text-label-md text-light-primary hover:underline no-print"
            >
              View Customer Khata
            </Link>
          </header>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Customer Name
              </dt>
              <dd className="font-label text-label-lg text-light-on-surface">{sale.customerName}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Phone</dt>
              <dd className="font-body text-body-sm text-light-on-surface tabular-nums">
                {sale.customerPhone}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Address</dt>
              <dd className="font-body text-body-sm text-light-on-surface">
                {customer?.address || 'Okara, Punjab'}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Customer Account
              </dt>
              <dd className="font-label text-label-md text-light-on-surface">Customer Khata</dd>
            </div>
          </dl>
        </section>

        {/* Sold Items */}
        <section aria-label="Sold Items" className="flex flex-col gap-2.5">
          <h3 className="font-headline text-headline-sm text-light-on-surface">Sold Items</h3>
          <div className="overflow-x-auto border border-light-outline rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-3.5 py-2.5 font-label text-label-md text-light-on-surface-variant">
                    Product
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Quantity
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Rate
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface-variant">
                    Line Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-2.5">
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface">
                          {item.productName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {item.category} • {item.packing}
                        </span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-body text-body-sm text-light-on-surface tabular-nums">
                      {item.qty} {item.unit}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {formatPKR(item.rate)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-surface tabular-nums">
                      {formatPKR(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-light-surface-variant border-t border-light-outline">
                <tr>
                  <td colSpan={3} className="px-3.5 py-2.5 font-label text-label-md text-light-on-surface">
                    Total
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-headline text-headline-sm text-light-on-surface tabular-nums">
                    {formatPKR(sale.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Amount Breakdown */}
        <section
          aria-label="Amount Breakdown"
          className="p-4 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-1.5"
        >
          <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
            <span>Subtotal</span>
            <span className="tabular-nums text-light-on-surface">{formatPKR(sale.subtotal)}</span>
          </div>
          <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
            <span>Discount</span>
            <span className="tabular-nums">{formatPKR(sale.discount)}</span>
          </div>
          <div className="pt-1.5 border-t border-light-outline flex justify-between font-headline text-headline-sm text-light-on-surface">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatPKR(sale.totalAmount)}</span>
          </div>
          <div className="flex justify-between font-label text-label-md text-light-on-secondary-container">
            <span>Amount Received</span>
            <span className="tabular-nums">{formatPKR(sale.receivedAmount)}</span>
          </div>
          <div className="flex justify-between font-headline text-headline-sm text-tertiary-40">
            <span>Remaining Balance</span>
            <span className="tabular-nums">{formatPKR(remaining)}</span>
          </div>
        </section>

        {/* Payment History */}
        <section aria-label="Payment History" className="flex flex-col gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-headline-sm text-light-on-surface">Payment History</h3>
            {remaining > 0 && sale.status !== 'Reversed' && (
              <button
                type="button"
                onClick={openReceiveModal}
                className="font-label text-label-md text-light-primary hover:underline cursor-pointer no-print"
              >
                + Receive Payment
              </button>
            )}
          </header>
          <div className="overflow-x-auto border border-light-outline rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-variant border-b border-light-outline">
                <tr>
                  <th className="px-3.5 py-2 font-label text-label-md text-light-on-surface-variant">
                    Date
                  </th>
                  <th className="px-3.5 py-2 font-label text-label-md text-light-on-surface-variant">
                    Reference
                  </th>
                  <th className="px-3.5 py-2 font-label text-label-md text-light-on-surface-variant">
                    Method
                  </th>
                  <th className="px-3.5 py-2 text-right font-label text-label-md text-light-on-surface-variant">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline">
                {sale.payments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3.5 py-3 text-center font-body text-body-sm text-light-on-surface-variant">
                      No payments received yet.
                    </td>
                  </tr>
                ) : (
                  sale.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3.5 py-2.5 font-body text-body-sm text-light-on-surface-variant">
                        {p.date}
                      </td>
                      <td className="px-3.5 py-2.5 font-label text-label-md text-light-on-surface">
                        {p.reference}
                      </td>
                      <td className="px-3.5 py-2.5 font-body text-body-sm text-light-on-surface">
                        {p.method}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-label text-label-md text-light-on-secondary-container tabular-nums">
                        {formatPKR(p.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-light-surface-variant border-t border-light-outline">
                <tr>
                  <td colSpan={3} className="px-3.5 py-2 font-label text-label-md text-light-on-surface">
                    Total Received
                  </td>
                  <td className="px-3.5 py-2 text-right font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                    {formatPKR(sale.receivedAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Customer Account Impact */}
        <section
          aria-label="Customer Account Impact"
          className="p-4 rounded border border-light-outline flex flex-col gap-2"
        >
          <header className="flex items-center justify-between gap-2 border-b border-light-outline pb-2">
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Customer Account Impact
            </h3>
            <Link
              to={`/customers-khata/${sale.customerCode}`}
              className="font-label text-label-md text-light-primary hover:underline no-print"
            >
              View Related Ledger Entry
            </Link>
          </header>
          <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
            <span>Sale Amount</span>
            <span className="tabular-nums text-light-on-surface">{formatPKR(sale.totalAmount)}</span>
          </div>
          <div className="flex justify-between font-body text-body-sm text-light-on-surface-variant">
            <span>Amount Received</span>
            <span className="tabular-nums text-light-on-secondary-container">
              {formatPKR(sale.receivedAmount)}
            </span>
          </div>
          <div className="flex justify-between font-label text-label-md text-tertiary-40">
            <span>Outstanding Created</span>
            <span className="tabular-nums">{formatPKR(remaining)}</span>
          </div>
        </section>

        {/* Transaction Information */}
        <section
          aria-label="Transaction Information"
          className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-2 gap-x-4 gap-y-2"
        >
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Invoice Number
            </span>
            <p className="font-label text-label-md text-light-on-surface">{sale.id}</p>
          </div>
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Created By
            </span>
            <p className="font-body text-body-sm text-light-on-surface">Hamid Mahmood</p>
          </div>
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Created Date
            </span>
            <p className="font-body text-body-sm text-light-on-surface">{sale.date}</p>
          </div>
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant">Statuses</span>
            <p className="font-body text-body-sm text-light-on-surface">
              {sale.status} • {payStatus}
            </p>
          </div>
        </section>
      </Drawer>

      {/* Receive Payment Modal */}
      <Modal
        open={receiveModalOpen}
        onClose={() => setReceiveModalOpen(false)}
        title="Receive Payment"
        subtitle={`${sale.customerName} • ${sale.id}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleReceiveSubmit} className="flex flex-col gap-4">
          {payErr && (
            <div className="px-3 py-2 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
              {payErr}
            </div>
          )}
          <div className="p-3 rounded bg-tertiary-95 border border-harvest-amber/40 flex justify-between items-center">
            <span className="font-label text-label-md text-light-on-tertiary-container">
              Remaining Balance
            </span>
            <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
              {formatPKR(remaining)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rec-date"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Payment Date
              </label>
              <input
                id="rec-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
            <div>
              <label
                htmlFor="rec-amount"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Amount Received
              </label>
              <input
                id="rec-amount"
                type="number"
                min={1}
                max={remaining}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rec-method"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Payment Method
              </label>
              <select
                id="rec-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="rec-ref"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Reference (Optional)
              </label>
              <input
                id="rec-ref"
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Optional..."
                className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="rec-notes"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Notes (Optional)
            </label>
            <textarea
              id="rec-notes"
              rows={2}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Optional note..."
              className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
            />
          </div>
          <footer className="pt-3 border-t border-light-outline flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReceiveModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Save Payment
            </button>
          </footer>
        </form>
      </Modal>

      {/* Reverse Sale Confirmation */}
      <Modal
        open={reverseModalOpen}
        onClose={() => setReverseModalOpen(false)}
        title="Reverse Sale Confirmation"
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
              onClick={handleConfirmReverse}
              className="px-4 py-2 rounded bg-error text-white font-label text-label-md cursor-pointer"
            >
              Confirm Reverse
            </button>
          </>
        }
      >
        <p className="font-body text-body-md text-light-on-surface-variant">
          Reversing <strong className="text-light-on-surface">{sale.id}</strong> restores sold item
          quantities back into store stock and adjusts {sale.customerName}&apos;s Khata balance.
        </p>
      </Modal>

      <PrintPreviewModal
        open={receiptPrintOpen}
        onClose={() => setReceiptPrintOpen(false)}
        title={`Store Sale Receipt — ${sale.id}`}
        subtitle="80mm thermal receipt formatted for ESC/POS & system thermal printers"
        pageFormat="thermal"
      >
        <ThermalStoreSaleReceipt
          sale={sale}
          customer={customer}
          recordedBy={user?.name}
        />
      </PrintPreviewModal>
    </>
  );
};
