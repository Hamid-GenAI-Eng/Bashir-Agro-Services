import React from 'react';
import { formatIsoToDisplayDate, formatNumber, todayIsoDate } from '@/lib/formatters';
import { Customer, KhataLedgerEntry } from '@/types/domain';

interface A4CustomerKhataStatementProps {
  customer: Customer;
  entries: KhataLedgerEntry[];
  fromDate: string;
  toDate: string;
  generatedBy?: string;
}

export const A4CustomerKhataStatement: React.FC<A4CustomerKhataStatementProps> = ({
  customer,
  entries,
  fromDate,
  toDate,
  generatedBy = 'Hamid Mahmood',
}) => {
  const totalDebit = entries.reduce((sum, e) => sum + e.debit, 0);
  const totalCredit = entries.reduce((sum, e) => sum + e.credit, 0);
  const closingReceivable = customer.storeBalance + customer.aaratBalance;
  const generatedDisplay = formatIsoToDisplayDate(todayIsoDate());
  const periodLabel = `${formatIsoToDisplayDate(fromDate)} – ${formatIsoToDisplayDate(toDate)}`;

  return (
    <article
      className="w-[794px] min-h-[1123px] bg-light-surface border border-light-outline px-10 py-10 flex flex-col justify-between gap-6 text-light-on-surface"
      aria-label="A4 Customer Khata Statement"
    >
      <div className="flex flex-col gap-6">
        {/* Document Header */}
        <header className="flex items-start justify-between gap-6 pb-5 border-b-2 border-deep-forest-navy">
          <div className="flex items-center gap-4">
            <img
              src="/assets/logo.png"
              alt="Bashir Agro Services Logo"
              className="h-14 w-auto object-contain shrink-0"
            />
            <div className="flex flex-col gap-0.5">
              <h1 className="font-headline text-headline-lg text-deep-forest-navy">
                Bashir Agro Services
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Chowk Dharam Kot, Daska
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Tel: 0321 3939363
              </p>
            </div>
          </div>

          <div className="text-right flex flex-col items-end gap-1">
            <span className="px-3 py-1 rounded-sm bg-deep-forest-navy text-light-on-sidebar font-headline text-label-lg uppercase tracking-wider">
              Customer Khata Statement
            </span>
            <span className="font-label text-label-md text-light-on-surface mt-1">
              Period: {periodLabel}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Generated: {generatedDisplay} · By {generatedBy}
            </span>
          </div>
        </header>

        {/* Customer Information Box */}
        <section
          aria-label="Customer Details"
          className="rounded bg-light-surface-variant border border-light-outline p-4 grid grid-cols-3 gap-4"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              Customer Account
            </span>
            <span className="font-headline text-headline-md text-light-on-surface">
              {customer.name}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Code: {customer.code} · Status: {customer.status}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              Contact &amp; Phone
            </span>
            <span className="font-label text-label-lg text-light-on-surface">
              {customer.name}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {customer.phone}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 text-right">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              Location / Address
            </span>
            <span className="font-label text-label-lg text-light-on-surface">
              {customer.address || '—'}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Account Ref: {customer.code}
            </span>
          </div>
        </section>

        {/* 4-Column Division-Aware Account Summary */}
        <section aria-label="Account Summary" className="grid grid-cols-4 gap-3">
          <div className="rounded border border-light-outline p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Agriculture Store
            </span>
            <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
              PKR {formatNumber(customer.storeBalance)}
            </span>
          </div>
          <div className="rounded border border-light-outline p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Aarat Trading
            </span>
            <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
              PKR {formatNumber(customer.aaratBalance)}
            </span>
          </div>
          <div className="rounded border border-light-outline p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Payments Received
            </span>
            <span className="font-metric text-metric-md text-light-on-secondary-container tabular-nums">
              PKR {formatNumber(totalCredit)}
            </span>
          </div>
          <div className="rounded border border-primary-teal/60 bg-primary-95/35 p-3.5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              Closing Receivable
            </span>
            <span className="font-metric text-metric-md text-primary-teal tabular-nums">
              PKR {formatNumber(closingReceivable)}
            </span>
          </div>
        </section>

        {/* Chronological Accounting Ledger Table */}
        <section
          aria-label="Ledger Statement Table"
          className="border border-light-outline rounded overflow-hidden"
        >
          <table className="w-full text-left border-collapse">
            <thead className="bg-deep-forest-navy text-light-on-sidebar">
              <tr>
                <th scope="col" className="pl-3 pr-2 py-2.5 font-label text-label-sm whitespace-nowrap">
                  Date
                </th>
                <th scope="col" className="px-2 py-2.5 font-label text-label-sm whitespace-nowrap">
                  Reference
                </th>
                <th scope="col" className="px-2 py-2.5 font-label text-label-sm whitespace-nowrap">
                  Division
                </th>
                <th scope="col" className="px-2 py-2.5 font-label text-label-sm">
                  Description
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-label text-label-sm whitespace-nowrap">
                  Debit (+)
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-label text-label-sm whitespace-nowrap">
                  Credit (−)
                </th>
                <th scope="col" className="pl-2 pr-3 py-2.5 text-right font-label text-label-sm whitespace-nowrap">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline text-body-sm">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-light-on-surface-variant">
                    No ledger entries found in the selected period.
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => {
                  const isAarat = entry.division === 'Aarat Trading';
                  return (
                    <tr key={entry.id} className={idx % 2 === 1 ? 'bg-light-surface-variant/50' : ''}>
                      <td className="pl-3 pr-2 py-3 text-light-on-surface-variant whitespace-nowrap tabular-nums">
                        {entry.date}
                      </td>
                      <td className="px-2 py-3 font-label text-label-md text-light-on-surface whitespace-nowrap tabular-nums">
                        {entry.reference}
                      </td>
                      <td
                        className={`px-2 py-3 whitespace-nowrap ${
                          entry.division
                            ? isAarat
                              ? 'text-agriculture-green font-medium'
                              : 'text-primary-teal font-medium'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {isAarat ? 'Aarat' : entry.division === 'Agriculture Store' ? 'Store' : 'All'}
                      </td>
                      <td className="px-2 py-3 text-light-on-surface">{entry.description}</td>
                      <td className="px-2 py-3 text-right text-tertiary-40 font-medium tabular-nums whitespace-nowrap">
                        {entry.debit > 0 ? `PKR ${formatNumber(entry.debit)}` : '—'}
                      </td>
                      <td className="px-2 py-3 text-right text-light-on-secondary-container font-medium tabular-nums whitespace-nowrap">
                        {entry.credit > 0 ? `PKR ${formatNumber(entry.credit)}` : '—'}
                      </td>
                      <td className="pl-2 pr-3 py-3 text-right font-headline text-label-md text-light-on-surface tabular-nums whitespace-nowrap">
                        PKR {formatNumber(entry.runningBalance)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-light-surface-variant border-t-2 border-light-outline-strong">
              <tr>
                <td colSpan={4} className="pl-3 pr-2 py-3 font-headline text-label-lg text-light-on-surface">
                  Statement Totals ({entries.length} {entries.length === 1 ? 'Entry' : 'Entries'})
                </td>
                <td className="px-2 py-3 text-right font-headline text-label-lg text-tertiary-40 tabular-nums whitespace-nowrap">
                  PKR {formatNumber(totalDebit)}
                </td>
                <td className="px-2 py-3 text-right font-headline text-label-lg text-light-on-secondary-container tabular-nums whitespace-nowrap">
                  PKR {formatNumber(totalCredit)}
                </td>
                <td className="pl-2 pr-3 py-3 text-right font-headline text-label-lg text-light-on-surface tabular-nums whitespace-nowrap">
                  PKR {formatNumber(closingReceivable)}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Accounting Note */}
        <div className="rounded bg-light-surface-variant border border-light-outline px-4 py-3 flex items-center justify-between gap-4 text-body-sm text-light-on-surface-variant">
          <span>
            <strong>Accounting Note:</strong> Debit (+) increases the receivable balance owed by the
            customer. Credit (−) reduces the receivable balance.
          </span>
          <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
            Currency: PKR
          </span>
        </div>
      </div>

      {/* Signatures & Document Footer */}
      <footer className="flex flex-col gap-6 pt-6">
        <div className="grid grid-cols-2 gap-12 pt-8">
          <div className="border-t border-light-outline-strong pt-2 flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-on-surface">
              Prepared By: {generatedBy}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Bashir Agro Services
            </span>
          </div>
          <div className="border-t border-light-outline-strong pt-2 flex flex-col gap-0.5 text-right">
            <span className="font-label text-label-md text-light-on-surface">
              Customer / Authorized Signature
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {customer.name} ({customer.code})
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-light-outline flex items-center justify-between text-label-sm text-light-on-surface-variant">
          <span>Bashir Agro Services · Chowk Dharam Kot, Daska · Tel: 0321 3939363</span>
          <span>Page 1 of 1 · Developed by Code Envision Technologies</span>
        </div>
      </footer>
    </article>
  );
};
