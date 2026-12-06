import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { khataService } from '@/services/khataService';
import { formatIsoToDisplayDate, formatNumber, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { customerPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface SaleRow {
  id: string;
  commodityCode: string;
  qty: number;
  unit: 'Mann' | 'kg';
  rate: number;
  discount: number;
}

export const AaratSaleFormPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => khataService.listCustomers(),
  });
  const { data: commodities = [] } = useQuery({
    queryKey: ['commodities'],
    queryFn: () => aaratService.listCommodities(),
  });
  const { data: existing } = useQuery({
    queryKey: ['aarat-sale', editId],
    queryFn: () => (editId ? aaratService.getSale(editId) : Promise.resolve(undefined)),
    enabled: Boolean(editId),
  });

  const [customerCode, setCustomerCode] = useState('CUS-002');
  const [saleDate, setSaleDate] = useState(() => todayIsoDate());
  const [dispatchRef, setDispatchRef] = useState('');
  const [rows, setRows] = useState<SaleRow[]>([
    { id: 'r1', commodityCode: 'CMD-101', qty: 40, unit: 'Mann', rate: 4500, discount: 0 },
  ]);
  const [overallDeduction, setOverallDeduction] = useState(0);
  const [receivedNow, setReceivedNow] = useState(0);
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [notes, setNotes] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cStatus, setCStatus] = useState<'Active' | 'Inactive'>('Active');
  const [cNotes, setCNotes] = useState('');
  const [cErr, setCErr] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setCustomerCode(existing.customerCode);
      setSaleDate(existing.isoDate || todayIsoDate());
      setDispatchRef(existing.dispatchRef || '');
      setRows([
        {
          id: 'r1',
          commodityCode: existing.commodityCode,
          qty: existing.qty,
          unit: existing.unit,
          rate: existing.ratePerUnit,
          discount: existing.discount,
        },
      ]);
      setOverallDeduction(0);
      setReceivedNow(existing.receivedAmount);
      setNotes(existing.notes || '');
    }
  }, [existing]);

  useEffect(() => {
    if (!editId && customers.length > 0 && !customers.some((c) => c.code === customerCode)) {
      setCustomerCode(customers[0]!.code);
    }
  }, [editId, customers, customerCode]);

  useEffect(() => {
    if (!editId && commodities.length > 0) {
      setRows((prev) =>
        prev.map((row) => {
          if (commodities.some((c) => c.code === row.commodityCode)) return row;
          const first = commodities[0]!;
          return { ...row, commodityCode: first.code, rate: first.refSaleRatePerMann || row.rate };
        }),
      );
    }
  }, [editId, commodities]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.code === customerCode) ?? customers[0],
    [customers, customerCode],
  );

  const metrics = useMemo(() => {
    let subtotal = 0;
    let totalMann = 0;
    let totalRowDiscounts = 0;
    let hasExceeded = false;

    rows.forEach((r) => {
      const cmd = commodities.find((c) => c.code === r.commodityCode) ?? commodities[0];
      const kgPerMann = cmd?.kgPerMann || 40;
      const qtyMann = r.unit === 'kg' ? r.qty / kgPerMann : r.qty;
      totalMann += qtyMann;
      if (cmd && qtyMann > cmd.availMann) hasExceeded = true;
      totalRowDiscounts += roundPKR(r.discount);
      subtotal += Math.max(0, roundPKR(r.qty * r.rate) - roundPKR(r.discount));
    });

    const grandTotal = Math.max(0, subtotal - roundPKR(overallDeduction));
    const effectiveReceived = Math.min(grandTotal, roundPKR(receivedNow));
    const remaining = Math.max(0, grandTotal - effectiveReceived);
    const stockBlocked = hasExceeded;
    const payStatus =
      effectiveReceived === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

    return {
      subtotal,
      totalMann,
      totalKg: Math.round(totalMann * 40),
      totalDiscount: totalRowDiscounts + roundPKR(overallDeduction),
      grandTotal,
      effectiveReceived,
      remaining,
      hasExceeded,
      stockBlocked,
      payStatus,
    };
  }, [rows, commodities, overallDeduction, receivedNow]);

  const primaryRow = rows[0];
  const primaryCommodity =
    commodities.find((c) => c.code === primaryRow?.commodityCode) ?? commodities[0];

  const buildPayload = (status: 'Posted' | 'Draft') => ({
    id: editId,
    date: formatIsoToDisplayDate(saleDate),
    isoDate: saleDate,
    customerCode: selectedCustomer?.code || 'CUS-002',
    customerName: selectedCustomer?.name || 'Ali Traders',
    customerPhone: selectedCustomer?.phone || '0301-7654321',
    commodityCode: primaryCommodity?.code || 'CMD-101',
    commodityName:
      rows.length > 1 && primaryCommodity
        ? `${primaryCommodity.name} (+${rows.length - 1})`
        : primaryCommodity?.name || 'Super Basmati Paddy',
    qty: rows.length === 1 ? primaryRow.qty : Math.round(metrics.totalMann * 100) / 100,
    unit: rows.length === 1 ? primaryRow.unit : ('Mann' as const),
    qtyInMann: Math.round(metrics.totalMann * 100) / 100,
    ratePerUnit:
      rows.length === 1
        ? primaryRow.rate
        : metrics.totalMann > 0
          ? roundPKR(metrics.subtotal / metrics.totalMann)
          : 0,
    discount: metrics.totalDiscount,
    totalAmount: metrics.grandTotal,
    receivedAmount: metrics.effectiveReceived,
    status,
    dispatchRef: dispatchRef.trim() || undefined,
    notes: [payMethod, notes].filter(Boolean).join(' · ') || undefined,
  });

  const handleSaveDraft = async () => {
    try {
      await aaratService.saveSale(buildPayload('Draft'));
      await queryClient.invalidateQueries();
      showToast('Aarat sale saved as Draft', 'success');
      navigate('/aarat/sales');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save Aarat sale draft', 'error');
    }
  };

  const handleConfirmPost = async () => {
    try {
      const saved = await aaratService.saveSale(buildPayload('Posted'));
      await queryClient.invalidateQueries();
      setConfirmOpen(false);
      showToast('Aarat Sale posted! Commodity Stock and Aarat Customer Khata updated.', 'success');
      navigate(`/aarat/sales/${saved.id}`);
    } catch (err) {
      setConfirmOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to post Aarat sale', 'error');
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCErr(null);
    const parsed = customerPartySchema.safeParse({
      name: cName,
      phone: cPhone,
      address: cAddress,
      openingBalance: 0,
      openingAaratBalance: 0,
      status: cStatus,
      notes: cNotes,
    });
    if (!parsed.success) {
      setCErr(parsed.error.issues[0]?.message || 'Invalid customer details');
      return;
    }
    try {
      const created = await khataService.addCustomer({
        name: parsed.data.name,
        phone: parsed.data.phone,
        address: parsed.data.address,
        openingBalance: 0,
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      setCustomerCode(created.code);
      setCustModalOpen(false);
      setCName('');
      setCPhone('');
      setCAddress('');
      setCStatus('Active');
      setCNotes('');
      showToast(`Customer "${created.name}" added and selected`, 'success');
    } catch (err) {
      setCErr(err instanceof Error ? err.message : 'Unable to save customer');
    }
  };

  const addRow = () => {
    const fallback = commodities[1] ?? commodities[0];
    setRows((prev) => [
      ...prev,
      {
        id: `r-${Date.now()}`,
        commodityCode: fallback?.code || 'CMD-102',
        qty: 10,
        unit: 'Mann',
        rate: fallback?.refSaleRatePerMann || 4100,
        discount: 0,
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<SaleRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
              {editId ? `Edit Aarat Sale — ${editId}` : 'Create New Aarat Sale'}
            </h1>
            {existing && (
              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-md">
                {existing.status} · {existing.id}
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Sell Aarat commodities to customers, deduct commodity stock, and update Aarat Customer
            Khata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/aarat/sales"
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap cursor-pointer"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={metrics.stockBlocked || rows.length === 0}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Save &amp; Post Sale</span>
          </button>
        </div>
      </section>

      {/* Error Banner */}
      {metrics.stockBlocked && (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>Requested quantity exceeds available commodity stock.</span>
        </div>
      )}

      {/* 1. Customer Information */}
      <section
        aria-label="Customer Information"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <header className="border-b border-light-outline pb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Customer Information
          </h2>
          <button
            type="button"
            onClick={() => setCustModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">person_add</span>
            <span>Add New Customer</span>
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-2">
            <label
              htmlFor="customer-select"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Customer (Shared Ledger) <span className="text-error-30">*</span>
            </label>
            <select
              id="customer-select"
              value={customerCode}
              onChange={(e) => setCustomerCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            >
              {customers
                .filter((c) => c.status === 'Active' || c.code === customerCode)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} — {c.phone}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sale-date"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Sale Date <span className="text-error-30">*</span>
            </label>
            <input
              id="sale-date"
              type="date"
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>

          <div>
            <label
              htmlFor="sale-number"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Aarat Sale No.
            </label>
            <input
              id="sale-number"
              type="text"
              readOnly
              value={editId || 'AAR-0019'}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-headline text-headline-sm tabular-nums cursor-default"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-4">
            <label
              htmlFor="sale-ref"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Dispatch / Gate Pass Reference (Optional)
            </label>
            <input
              id="sale-ref"
              type="text"
              value={dispatchRef}
              onChange={(e) => setDispatchRef(e.target.value)}
              placeholder="e.g. Truck #LHR-9021 or Bilti #442"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        {/* Selected Customer Strip */}
        {selectedCustomer && (
          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Customer
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {selectedCustomer.name}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Phone &amp; Address
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {selectedCustomer.phone} · {selectedCustomer.address}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Aarat Division Balance
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(selectedCustomer.aaratBalance)}
              </span>
            </div>
            <div className="flex sm:justify-end">
              <Link
                to={`/customers-khata/${selectedCustomer.code}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99"
              >
                <span>View Customer Khata</span>
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* 2. Commodity Sale Items */}
      <section
        aria-label="Commodity Sale Items"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-6 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Commodity Items
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Select commodities, check available commodity stock, and enter quantity, unit, rate
              and approved discount.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {rows.length} {rows.length === 1 ? 'commodity added' : 'commodities added'}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-5 pr-3 py-3 font-label text-label-md text-light-on-surface-variant min-w-[210px]">
                  Commodity
                </th>
                <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Available Stock
                </th>
                <th className="px-3 py-3 text-right font-label text-label-md text-light-on-surface-variant w-28">
                  Quantity
                </th>
                <th className="px-3 py-3 font-label text-label-md text-light-on-surface-variant w-28">
                  Unit
                </th>
                <th className="px-3 py-3 text-right font-label text-label-md text-light-on-surface-variant w-32">
                  Sale Rate
                </th>
                <th className="px-3 py-3 text-right font-label text-label-md text-light-on-surface-variant w-28">
                  Discount
                </th>
                <th className="px-3 py-3 text-right font-label text-label-md text-light-on-surface-variant w-32">
                  Line Total
                </th>
                <th className="pl-3 pr-5 py-3 text-right font-label text-label-md text-light-on-surface-variant">
                  Remove
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {rows.map((r, idx) => {
                const cmd = commodities.find((c) => c.code === r.commodityCode) ?? commodities[0];
                const lineTotal = Math.max(0, roundPKR(r.qty * r.rate) - roundPKR(r.discount));
                return (
                  <tr key={r.id}>
                    <td className="pl-5 pr-3 py-3">
                      <select
                        value={r.commodityCode}
                        onChange={(e) => {
                          const nextCode = e.target.value;
                          const nextCmd = commodities.find((c) => c.code === nextCode);
                          const kgFactor = nextCmd?.kgPerMann || 40;
                          const baseRate = nextCmd?.refSaleRatePerMann || 0;
                          updateRow(idx, {
                            commodityCode: nextCode,
                            rate: r.unit === 'kg' ? roundPKR(baseRate / kgFactor) : baseRate,
                          });
                        }}
                        className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                      >
                        {commodities
                          .filter((c) => c.status === 'Active' || c.code === r.commodityCode)
                          .map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className="px-3 py-3 font-label text-label-md text-light-on-secondary-container whitespace-nowrap tabular-nums">
                      {formatNumber(cmd?.availMann ?? 0, 1)} Mann
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        min={0.1}
                        step={0.1}
                        value={r.qty}
                        onChange={(e) =>
                          updateRow(idx, { qty: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={r.unit}
                        onChange={(e) => {
                          const nextUnit = e.target.value as 'Mann' | 'kg';
                          const kgFactor = cmd?.kgPerMann || 40;
                          const baseRate = cmd?.refSaleRatePerMann || r.rate;
                          updateRow(idx, {
                            unit: nextUnit,
                            rate: nextUnit === 'kg' ? roundPKR(baseRate / kgFactor) : baseRate,
                          });
                        }}
                        className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline font-body text-body-sm"
                      >
                        <option value="Mann">Mann</option>
                        <option value="kg">KG</option>
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        min={0}
                        value={r.rate}
                        onChange={(e) =>
                          updateRow(idx, { rate: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="number"
                        min={0}
                        value={r.discount}
                        onChange={(e) =>
                          updateRow(idx, { discount: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-3 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatPKR(lineTotal)}
                    </td>
                    <td className="pl-3 pr-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={rows.length <= 1}
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-error-95 hover:text-error-30 disabled:opacity-40 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {metrics.hasExceeded && (
          <div className="mx-4 mt-3 px-4 py-3 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">warning</span>
            <span>
              Requested quantity exceeds available commodity stock. Record an Aarat Purchase or
              reduce the sale quantity before posting.
            </span>
          </div>
        )}

        <footer className="px-6 py-4 border-t border-light-outline bg-light-surface-variant flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add Commodity</span>
          </button>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Configured conversion: 1 Mann = 40 KG
          </span>
        </footer>
      </section>

      {/* 3. Payment Information & Summary */}
      <section
        aria-label="Payment Information and Summary"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
      >
        <article className="lg:col-span-2 bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5">
          <header className="border-b border-light-outline pb-3.5 flex items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Payment Information
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md ${
                metrics.payStatus === 'Paid'
                  ? 'bg-secondary-95 text-light-on-secondary-container'
                  : metrics.payStatus === 'Partially Paid'
                    ? 'bg-tertiary-95 text-light-on-tertiary-container'
                    : 'bg-error-95 text-error-30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  metrics.payStatus === 'Paid'
                    ? 'bg-agriculture-green'
                    : metrics.payStatus === 'Partially Paid'
                      ? 'bg-harvest-amber'
                      : 'bg-error'
                }`}
              />
              <span>{metrics.payStatus}</span>
            </span>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="received-now"
                  className="block font-label text-label-lg text-light-on-surface"
                >
                  Received Now (PKR)
                </label>
                <button
                  type="button"
                  onClick={() => setReceivedNow(metrics.grandTotal)}
                  className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  Full Amount
                </button>
              </div>
              <input
                id="received-now"
                type="number"
                min={0}
                max={metrics.grandTotal}
                value={receivedNow}
                onChange={(e) => setReceivedNow(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="pay-method"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Method
              </label>
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="pay-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Notes (Optional)
              </label>
              <input
                id="pay-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional receipt or bank reference..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Grand Total
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(metrics.grandTotal)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Amount Received
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(metrics.effectiveReceived)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Remaining Receivable
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(metrics.remaining)}
              </span>
            </div>
          </div>
        </article>

        {/* Summary Aside */}
        <aside
          aria-label="Sale Summary"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3.5">
            <h2 className="font-headline text-headline-md text-light-on-surface">Sale Summary</h2>
          </header>

          <dl className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-md text-light-on-surface-variant">Subtotal</dt>
              <dd className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(metrics.subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="overall-deduction"
                className="font-body text-body-sm text-light-on-surface-variant"
              >
                Approved Deduction (PKR)
              </label>
              <input
                id="overall-deduction"
                type="number"
                min={0}
                value={overallDeduction}
                onChange={(e) => setOverallDeduction(Math.max(0, Number(e.target.value)))}
                className="w-28 px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums"
              />
            </div>
            <div className="pt-3 border-t border-light-outline flex flex-col gap-1">
              <dt className="font-label text-label-md text-light-on-surface-variant">Grand Total</dt>
              <dd className="font-metric text-metric-lg text-light-primary tabular-nums">
                {formatPKR(metrics.grandTotal)}
              </dd>
            </div>
            <div className="p-3 rounded bg-tertiary-95 border border-harvest-amber/40 text-body-sm text-light-on-tertiary-container">
              Stock Deducted:{' '}
              <strong>
                −{formatNumber(metrics.totalMann, 2)} Mann (−{formatNumber(metrics.totalKg)} KG)
              </strong>
            </div>
          </dl>
        </aside>
      </section>

      {/* Bottom Action Bar */}
      <footer className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-light-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-light-primary">info</span>
          <span className="font-body text-body-sm">
            Posting deducts Commodity Stock and creates an Aarat division receivable in Customer
            Khata.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/aarat/sales"
            className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={metrics.stockBlocked || rows.length === 0}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Save &amp; Post Sale</span>
          </button>
        </div>
      </footer>

      {/* Inline Add New Customer Modal */}
      <Modal
        open={custModalOpen}
        onClose={() => setCustModalOpen(false)}
        title="Add New Customer"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddCustomer} className="flex flex-col gap-4" noValidate>
          {cErr && <div className="px-3 py-2 rounded bg-error-95 text-error-30 text-sm">{cErr}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-cust-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Customer Name <span className="text-error-30">*</span>
              </label>
              <input
                id="new-cust-name"
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="e.g. Bismillah Rice Mills"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="new-cust-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="new-cust-phone"
                type="tel"
                required
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-cust-addr"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                City / Mandi Address <span className="text-error-30">*</span>
              </label>
              <input
                id="new-cust-addr"
                type="text"
                required
                value={cAddress}
                onChange={(e) => setCAddress(e.target.value)}
                placeholder="e.g. Depalpur Road, Okara"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="new-cust-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Status
              </label>
              <select
                id="new-cust-status"
                value={cStatus}
                onChange={(e) => setCStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label
              htmlFor="new-cust-notes"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Notes (Optional)
            </label>
            <textarea
              id="new-cust-notes"
              rows={2}
              value={cNotes}
              onChange={(e) => setCNotes(e.target.value)}
              placeholder="Wholesale buyer notes..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCustModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Post Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm & Post Aarat Sale"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Posting will deduct commodity stock and record the Aarat receivable in Customer Khata.
          </p>
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-2 text-body-sm">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Customer:</span>
              <strong>{selectedCustomer?.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Stock Out:</span>
              <strong>
                {formatNumber(metrics.totalMann, 2)} Mann ({formatNumber(metrics.totalKg)} KG)
              </strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-light-outline">
              <span>Grand Total:</span>
              <strong className="text-light-primary">{formatPKR(metrics.grandTotal)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Received / Remaining:</span>
              <span>
                {formatPKR(metrics.effectiveReceived)} / {formatPKR(metrics.remaining)}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Back to Edit
            </button>
            <button
              type="button"
              onClick={handleConfirmPost}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              Confirm &amp; Post
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};
