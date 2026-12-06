import React from 'react';
import { formatNumber } from '@/lib/formatters';
import { PurchaseRecord, Supplier } from '@/types/domain';
import { BarcodeSvg } from './BarcodeSvg';

interface ThermalPurchaseReceiptProps {
  purchase: PurchaseRecord;
  supplier?: Supplier;
  recordedBy?: string;
}

export const ThermalPurchaseReceipt: React.FC<ThermalPurchaseReceiptProps> = ({
  purchase,
  supplier,
  recordedBy = 'Hamid Mahmood',
}) => {
  const remaining = Math.max(0, purchase.totalAmount - purchase.paidAmount);
  const payBadge =
    purchase.status === 'Reversed'
      ? 'Reversed'
      : purchase.paidAmount <= 0
        ? `${purchase.status} · Unpaid`
        : remaining <= 0
          ? `${purchase.status} · Paid`
          : `${purchase.status} · Partially Paid`;

  const closingKhata = supplier?.currentBalance ?? remaining;
  const previousKhata =
    purchase.status === 'Posted' ? Math.max(0, closingKhata - remaining) : closingKhata;

  const unitTotals = Object.entries(
    purchase.items.reduce<Record<string, number>>((acc, item) => {
      acc[item.unit] = (acc[item.unit] ?? 0) + item.qty;
      return acc;
    }, {}),
  )
    .map(([unit, qty]) => `${formatNumber(qty)} ${unit}`)
    .join(', ');

  return (
    <article
      className="w-[380px] bg-light-surface border border-light-outline-strong px-5 py-6 flex flex-col gap-3.5 text-light-on-surface grayscale"
      aria-label="80mm Thermal Purchase Receipt"
    >
      {/* Store Logo & Header */}
      <header className="flex flex-col items-center text-center gap-1 pb-3 border-b border-dashed border-light-outline-strong">
        <img
          src="/assets/logo.png"
          alt="Bashir Agro Services Logo"
          className="h-12 w-auto object-contain grayscale contrast-125 mb-0.5"
        />
        <h1 className="font-headline text-headline-md text-light-on-surface tracking-tight">
          Bashir Agro Services
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Chowk Dharam Kot, Daska
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
          Tel: 0321 3939363
        </p>
        <div className="mt-1.5 w-full py-1.5 bg-light-on-surface text-light-surface font-headline text-label-lg uppercase tracking-widest rounded-sm">
          Purchase Receipt
        </div>
      </header>

      {/* Receipt Metadata */}
      <section
        aria-label="Receipt Metadata"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Receipt No:</span>
          <span className="font-headline text-label-lg text-light-on-surface tabular-nums">
            {purchase.id}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Date:</span>
          <span className="font-body text-light-on-surface tabular-nums">{purchase.date}</span>
        </div>
        {purchase.notes && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-light-on-surface-variant">Reference / Notes:</span>
            <span className="font-body text-light-on-surface tabular-nums truncate max-w-[190px]">
              {purchase.notes}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Status:</span>
          <span className="font-label text-label-md text-light-on-surface uppercase">
            {payBadge}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Recorded By:</span>
          <span className="font-body text-light-on-surface">
            {purchase.payments[0]?.recordedBy || recordedBy}
          </span>
        </div>
      </section>

      {/* Supplier Details */}
      <section
        aria-label="Supplier Details"
        className="flex flex-col gap-0.5 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
          Supplier
        </span>
        <span className="font-headline text-headline-sm text-light-on-surface">
          {purchase.supplierName}{' '}
          <span className="font-body text-body-sm text-light-on-surface-variant">
            ({purchase.supplierCode})
          </span>
        </span>
        <span className="font-body text-light-on-surface-variant tabular-nums">
          {supplier?.contactPerson ? `${supplier.contactPerson} · ` : ''}
          {purchase.supplierPhone}
        </span>
        {supplier?.address && (
          <span className="font-body text-light-on-surface-variant">{supplier.address}</span>
        )}
      </section>

      {/* Purchased Items */}
      <section
        aria-label="Purchased Items"
        className="flex flex-col gap-2 pb-3 border-b border-dashed border-light-outline-strong"
      >
        <div className="flex items-center justify-between font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant border-b border-light-outline pb-1.5">
          <span>Item / Qty × Rate</span>
          <span>Amount (PKR)</span>
        </div>

        <div className="flex flex-col gap-2.5 text-body-sm">
          {purchase.items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-on-surface">
                  {item.productName}
                </span>
                <span className="text-light-on-surface-variant tabular-nums">
                  {item.packing} · {formatNumber(item.qty)} {item.unit} × {formatNumber(item.rate)}
                </span>
              </div>
              <span className="font-headline text-label-lg text-light-on-surface tabular-nums shrink-0">
                {formatNumber(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-1.5 border-t border-light-outline flex items-center justify-between text-label-md text-light-on-surface-variant">
          <span>Total Items: {purchase.items.length}</span>
          <span>{unitTotals}</span>
        </div>
      </section>

      {/* Financial Totals */}
      <section
        aria-label="Purchase Totals"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-light-on-surface-variant">Subtotal</span>
          <span className="tabular-nums text-light-on-surface">
            PKR {formatNumber(purchase.subtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-light-on-surface-variant">Charges / Discount</span>
          <span className="tabular-nums text-light-on-surface">
            {purchase.otherCharges < 0
              ? `- PKR ${formatNumber(Math.abs(purchase.otherCharges))}`
              : `PKR ${formatNumber(purchase.otherCharges)}`}
          </span>
        </div>
        <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-light-outline">
          <span className="font-headline text-headline-sm text-light-on-surface">Grand Total</span>
          <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
            PKR {formatNumber(purchase.totalAmount)}
          </span>
        </div>
      </section>

      {/* Payment & Khata Summary */}
      <section
        aria-label="Payment and Khata Summary"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        {purchase.payments.map((p) => (
          <div key={p.id} className="flex items-center justify-between">
            <span className="text-light-on-surface-variant">
              Paid ({p.method} · {p.id})
            </span>
            <span className="tabular-nums text-light-on-surface">
              PKR {formatNumber(p.amount)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between font-label text-label-lg text-light-on-surface pt-1">
          <span>Total Paid</span>
          <span className="tabular-nums">PKR {formatNumber(purchase.paidAmount)}</span>
        </div>
        <div className="flex items-center justify-between font-headline text-headline-sm text-light-on-surface">
          <span>Remaining Payable</span>
          <span className="tabular-nums">PKR {formatNumber(remaining)}</span>
        </div>

        <div className="mt-2 pt-2 border-t border-dashed border-light-outline-strong flex flex-col gap-0.5 bg-light-surface-variant p-2.5 rounded-sm">
          <div className="flex items-center justify-between text-label-md text-light-on-surface-variant">
            <span>Previous Khata Balance</span>
            <span className="tabular-nums">PKR {formatNumber(previousKhata)}</span>
          </div>
          <div className="flex items-center justify-between font-headline text-label-lg text-light-on-surface">
            <span>Closing Khata Payable</span>
            <span className="tabular-nums">PKR {formatNumber(closingKhata)}</span>
          </div>
        </div>
      </section>

      {/* Barcode & Footer */}
      <footer className="flex flex-col items-center text-center gap-1.5 pt-1">
        <BarcodeSvg label={purchase.id} />
        <span className="font-label text-label-sm tracking-widest text-light-on-surface tabular-nums">
          {purchase.id} · {purchase.date.toUpperCase()}
        </span>
        <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
          Goods received and verified in store stock.
        </p>
        <p className="font-label text-label-sm text-light-on-surface-variant">
          Developed by Code Envision Technologies
        </p>
      </footer>
    </article>
  );
};
