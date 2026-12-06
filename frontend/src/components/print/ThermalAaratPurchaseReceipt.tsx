import React from 'react';
import { formatNumber } from '@/lib/formatters';
import { AaratPurchase, Farmer } from '@/types/domain';
import { BarcodeSvg } from './BarcodeSvg';

interface ThermalAaratPurchaseReceiptProps {
  purchase: AaratPurchase;
  farmer?: Farmer;
  recordedBy?: string;
}

export const ThermalAaratPurchaseReceipt: React.FC<ThermalAaratPurchaseReceiptProps> = ({
  purchase,
  farmer,
  recordedBy = 'Hamid Mahmood',
}) => {
  const totalDeductions = purchase.deductions.reduce((sum, d) => sum + d.amount, 0);
  const netPayable = Math.max(0, purchase.grossAmount - totalDeductions);
  const remaining = Math.max(0, netPayable - purchase.paidAmount);
  const netMann = Math.round((purchase.netWeightKg / 40) * 100) / 100;

  const payBadge =
    purchase.status === 'Reversed'
      ? 'Reversed'
      : purchase.paidAmount <= 0
        ? `${purchase.status} · Unpaid`
        : remaining <= 0
          ? `${purchase.status} · Paid`
          : `${purchase.status} · Partially Paid`;

  const closingKhata = farmer?.currentPayable ?? remaining;
  const previousKhata =
    purchase.status === 'Posted' ? Math.max(0, closingKhata - remaining) : closingKhata;

  return (
    <article
      className="w-[380px] bg-light-surface border border-light-outline-strong px-5 py-6 flex flex-col gap-3.5 text-light-on-surface grayscale"
      aria-label="80mm Thermal Aarat Purchase Receipt"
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
          Aarat Purchase Receipt
        </div>
      </header>

      {/* Slip Metadata */}
      <section
        aria-label="Aarat Slip Metadata"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Aarat Slip No:</span>
          <span className="font-headline text-label-lg text-light-on-surface tabular-nums">
            {purchase.id}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-light-on-surface-variant">Date:</span>
          <span className="font-body text-light-on-surface tabular-nums">{purchase.date}</span>
        </div>
        {(purchase.vehicleRef || purchase.lotRef) && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-light-on-surface-variant">Vehicle / Lot Ref:</span>
            <span className="font-body text-light-on-surface tabular-nums">
              {[purchase.vehicleRef, purchase.lotRef].filter(Boolean).join(' · ')}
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

      {/* Farmer Details */}
      <section
        aria-label="Farmer Details"
        className="flex flex-col gap-0.5 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
          Farmer / Grower
        </span>
        <span className="font-headline text-headline-sm text-light-on-surface">
          {purchase.farmerName}{' '}
          <span className="font-body text-body-sm text-light-on-surface-variant">
            ({purchase.farmerCode})
          </span>
        </span>
        <span className="font-body text-light-on-surface-variant tabular-nums">
          {purchase.phone} · {purchase.village}
        </span>
      </section>

      {/* Commodity Weight & Rate Breakdown */}
      <section
        aria-label="Purchased Commodities"
        className="flex flex-col gap-2 pb-3 border-b border-dashed border-light-outline-strong"
      >
        <div className="flex items-center justify-between font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant border-b border-light-outline pb-1.5">
          <span>Commodity / Weight × Rate</span>
          <span>Amount (PKR)</span>
        </div>

        <div className="flex flex-col gap-3 text-body-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg text-light-on-surface">
                {purchase.commodityName}
              </span>
              <span className="text-light-on-surface-variant tabular-nums">
                Gross {formatNumber(purchase.grossWeightKg)} − Tare {formatNumber(purchase.bardanaKg)} KG
              </span>
              <span className="text-light-on-surface-variant tabular-nums">
                Net {formatNumber(purchase.netWeightKg)} KG ({formatNumber(netMann, 2)} Md) ×{' '}
                {formatNumber(purchase.ratePer40Kg)}/Md
              </span>
            </div>
            <span className="font-headline text-label-lg text-light-on-surface tabular-nums shrink-0">
              {formatNumber(purchase.grossAmount)}
            </span>
          </div>
        </div>

        <div className="pt-1.5 border-t border-light-outline flex items-center justify-between text-label-md text-light-on-surface-variant tabular-nums">
          <span>Net {formatNumber(purchase.netWeightKg)} KG</span>
          <span>{formatNumber(netMann, 2)} Maunds</span>
        </div>
      </section>

      {/* Deductions & Net Payable */}
      <section
        aria-label="Aarat Deductions and Totals"
        className="flex flex-col gap-1 pb-3 border-b border-dashed border-light-outline-strong text-body-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-light-on-surface-variant">Gross Commodity Value</span>
          <span className="tabular-nums text-light-on-surface">
            PKR {formatNumber(purchase.grossAmount)}
          </span>
        </div>
        {purchase.deductions.map((ded) => (
          <div key={ded.id} className="flex items-center justify-between gap-2">
            <span className="text-light-on-surface-variant">
              {ded.type}
              {ded.description ? ` (${ded.description})` : ''}
            </span>
            <span className="tabular-nums text-light-on-surface shrink-0">
              - PKR {formatNumber(ded.amount)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-light-outline">
          <span className="font-headline text-headline-sm text-light-on-surface">
            Net Farmer Payable
          </span>
          <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
            PKR {formatNumber(netPayable)}
          </span>
        </div>
      </section>

      {/* Payment & Farmer Khata Summary */}
      <section
        aria-label="Payment and Farmer Khata Summary"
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
        <div className="flex items-center justify-between font-label text-label-lg text-light-on-surface pt-0.5">
          <span>Total Paid</span>
          <span className="tabular-nums">PKR {formatNumber(purchase.paidAmount)}</span>
        </div>
        <div className="flex items-center justify-between font-headline text-headline-sm text-light-on-surface pt-0.5">
          <span>Remaining Payable</span>
          <span className="tabular-nums">PKR {formatNumber(remaining)}</span>
        </div>

        <div className="mt-2 pt-2 border-t border-dashed border-light-outline-strong flex flex-col gap-0.5 bg-light-surface-variant p-2.5 rounded-sm">
          <div className="flex items-center justify-between text-label-md text-light-on-surface-variant">
            <span>Previous Farmer Khata</span>
            <span className="tabular-nums">PKR {formatNumber(previousKhata)}</span>
          </div>
          <div className="flex items-center justify-between font-headline text-label-lg text-light-on-surface">
            <span>Closing Farmer Payable</span>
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
          Weight verified at Mandi Weighbridge.
        </p>
        <p className="font-label text-label-sm text-light-on-surface-variant">
          Developed by Code Envision Technologies
        </p>
      </footer>
    </article>
  );
};
