import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { purchaseService } from '@/services/purchaseService';
import { stockService } from '@/services/stockService';
import { khataService } from '@/services/khataService';
import { PaymentMethod, PurchaseItem } from '@/types/domain';
import { formatIsoToDisplayDate, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { supplierPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface DraftPurchaseRow {
  rowId: string;
  productCode: string;
  qty: number;
  unit: string;
  rate: number;
}

export const PurchaseFormPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const reorderProductCode = (location.state as { reorderProductCode?: string } | null)
    ?.reorderProductCode;

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => khataService.listSuppliers(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
  });

  const { data: existing } = useQuery({
    queryKey: ['purchase', editId],
    queryFn: () => (editId ? purchaseService.getById(editId) : Promise.resolve(undefined)),
    enabled: Boolean(editId),
  });

  const [supplierCode, setSupplierCode] = useState('SUP-001');
  const [purchaseDate, setPurchaseDate] = useState(() => todayIsoDate());
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [referenceNotes, setReferenceNotes] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);
  const [paidNow, setPaidNow] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<DraftPurchaseRow[]>([
    { rowId: 'pr1', productCode: reorderProductCode || 'AGR-SD-101', qty: 1, unit: 'Bag', rate: 0 },
  ]);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supStatus, setSupStatus] = useState<'Active' | 'Inactive'>('Active');
  const [supNotes, setSupNotes] = useState('');
  const [supErr, setSupErr] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setSupplierCode(existing.supplierCode);
      setPurchaseDate(existing.isoDate || todayIsoDate());
      setOtherCharges(existing.otherCharges);
      setPaidNow(existing.paidAmount);
      setNotes(existing.notes || '');
      setRows(
        existing.items.map((item, idx) => ({
          rowId: `pe-${idx}`,
          productCode: item.productCode,
          qty: item.qty,
          unit: item.unit || 'Bag',
          rate: item.rate,
        })),
      );
    }
  }, [existing]);

  useEffect(() => {
    if (!editId && suppliers.length > 0 && !suppliers.some((s) => s.code === supplierCode)) {
      setSupplierCode(suppliers[0]!.code);
    }
  }, [editId, suppliers, supplierCode]);

  useEffect(() => {
    if (!editId && !reorderProductCode && products.length > 0) {
      setRows((prev) =>
        prev.map((row) => {
          if (products.some((p) => p.code === row.productCode)) return row;
          const first = products[0]!;
          return {
            ...row,
            productCode: first.code,
            unit: first.unit || 'Bag',
            rate: first.purchasePrice,
          };
        }),
      );
    }
  }, [editId, reorderProductCode, products]);

  useEffect(() => {
    if (reorderProductCode && products.length) {
      const prod = products.find((p) => p.code === reorderProductCode);
      if (prod) {
        setRows([
          {
            rowId: 'reorder-1',
            productCode: prod.code,
            qty: Math.max(10, prod.minStock),
            unit: prod.unit || 'Bag',
            rate: prod.purchasePrice,
          },
        ]);
      }
    }
  }, [reorderProductCode, products]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.code === supplierCode) ?? suppliers[0],
    [suppliers, supplierCode],
  );

  const enrichedRows = useMemo(() => {
    return rows.map((r) => {
      const prod = products.find((p) => p.code === r.productCode);
      const lineTotal = roundPKR(r.qty * r.rate);
      const unitMismatch = prod ? r.unit.toLowerCase() !== prod.unit.toLowerCase() && !`${prod.unit}s`.toLowerCase().startsWith(r.unit.toLowerCase()) : false;
      return { ...r, prod, lineTotal, unitMismatch };
    });
  }, [rows, products]);

  const subtotal = enrichedRows.reduce((s, r) => s + r.lineTotal, 0);
  const grandTotal = Math.max(0, subtotal - roundPKR(discountAmount) + roundPKR(otherCharges));
  const remaining = Math.max(0, grandTotal - roundPKR(paidNow));
  const hasUnitMismatch = enrichedRows.some((r) => r.unitMismatch);

  const payStatus =
    paidNow === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

  const addRow = () => {
    const p = products[0];
    if (!p) return;
    setRows((prev) => [
      ...prev,
      {
        rowId: `pr-${Date.now()}`,
        productCode: p.code,
        qty: 10,
        unit: p.unit || 'Bag',
        rate: p.purchasePrice,
      },
    ]);
  };

  const updateRow = (rowId: string, patch: Partial<DraftPurchaseRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const next = { ...r, ...patch };
        if (patch.productCode) {
          const prod = products.find((p) => p.code === patch.productCode);
          if (prod) {
            next.rate = prod.purchasePrice;
            next.unit = prod.unit || 'Bag';
          }
        }
        return next;
      }),
    );
  };

  const buildPayload = (status: 'Posted' | 'Draft') => {
    const items: PurchaseItem[] = enrichedRows.map((r, idx) => ({
      id: `PI-${Date.now()}-${idx}`,
      productCode: r.productCode,
      productName: r.prod?.name || 'Product',
      category: r.prod?.category || 'Seeds',
      packing: r.prod?.packing || '50 KG Bag',
      unit: r.unit || r.prod?.unit || 'Bag',
      qty: r.qty,
      rate: r.rate,
      lineTotal: r.lineTotal,
    }));

    return {
      id: editId,
      date: formatIsoToDisplayDate(purchaseDate),
      isoDate: purchaseDate,
      supplierCode: selectedSupplier?.code || 'SUP-001',
      supplierName: selectedSupplier?.name || 'ABC Seeds',
      supplierPhone: selectedSupplier?.phone || '+92 300 4128901',
      itemsCount: items.length,
      items,
      subtotal,
      otherCharges: roundPKR(otherCharges) - roundPKR(discountAmount),
      totalAmount: grandTotal,
      paidAmount: Math.min(grandTotal, roundPKR(paidNow)),
      status,
      notes: notes || referenceNotes || (supplierInvoiceNo ? `Invoice ${supplierInvoiceNo}` : ''),
    };
  };

  const handleSaveDraft = async () => {
    try {
      await purchaseService.save(buildPayload('Draft'));
      await queryClient.invalidateQueries();
      showToast('Purchase saved as Draft', 'success');
      navigate('/purchases');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save purchase draft', 'error');
    }
  };

  const handleConfirmPost = async () => {
    try {
      await purchaseService.save(buildPayload('Posted'));
      await queryClient.invalidateQueries();
      setConfirmOpen(false);
      showToast('Purchase posted! Inventory and Supplier Khata updated.', 'success');
      navigate('/purchases');
    } catch (err) {
      setConfirmOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to post purchase', 'error');
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupErr(null);
    const parsed = supplierPartySchema.safeParse({
      name: supName,
      contactPerson: supContact,
      phone: supPhone,
      address: supAddress,
      openingBalance: 0,
      status: supStatus,
      notes: supNotes,
    });
    if (!parsed.success) {
      setSupErr(parsed.error.issues[0]?.message || 'Invalid supplier details');
      return;
    }
    try {
      const created = await khataService.addSupplier({
        name: parsed.data.name,
        ...(parsed.data.contactPerson ? { contactPerson: parsed.data.contactPerson } : {}),
        phone: parsed.data.phone,
        address: parsed.data.address,
        openingBalance: 0,
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      setSupplierCode(created.code);
      setSupplierModalOpen(false);
      setSupName('');
      setSupContact('');
      setSupPhone('');
      setSupAddress('');
      setSupStatus('Active');
      setSupNotes('');
      showToast(`Supplier "${created.name}" added and selected`, 'success');
    } catch (err) {
      setSupErr(err instanceof Error ? err.message : 'Unable to save supplier');
    }
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Page Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
            {editId ? `Edit Purchase — ${editId}` : 'Add New Purchase'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Record a supplier purchase and update inventory and supplier accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/purchases"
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
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Save &amp; Post Purchase</span>
          </button>
        </div>
      </section>

      {/* Purchase Information */}
      <section
        aria-label="Purchase Information"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <header className="border-b border-light-outline pb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Purchase Information
          </h2>
          <button
            type="button"
            onClick={() => setSupplierModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">person_add</span>
            <span>Add New Supplier</span>
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="supplier-select"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Supplier <span className="text-error-30">*</span>
            </label>
            <select
              id="supplier-select"
              value={supplierCode}
              onChange={(e) => setSupplierCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {suppliers
                .filter((s) => s.status === 'Active' || s.code === supplierCode)
                .map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} — {s.phone}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="purchase-date"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Purchase Date <span className="text-error-30">*</span>
            </label>
            <input
              id="purchase-date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div>
            <label
              htmlFor="supplier-invoice"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Supplier Invoice No. (Optional)
            </label>
            <input
              id="supplier-invoice"
              type="text"
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
              placeholder="e.g. INV-ABC-1025"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div>
            <label
              htmlFor="purchase-ref"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Reference / Notes (Optional)
            </label>
            <input
              id="purchase-ref"
              type="text"
              value={referenceNotes}
              onChange={(e) => setReferenceNotes(e.target.value)}
              placeholder="e.g. Rabi season stock order"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
        </div>

        {selectedSupplier && (
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Selected Supplier
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {selectedSupplier.name}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Contact Number
              </span>
              <span className="font-body text-body-md text-light-on-surface tabular-nums">
                {selectedSupplier.phone}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 sm:text-right">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Current Outstanding Balance
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(selectedSupplier.currentBalance)}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Purchase Items */}
      <section
        aria-label="Purchase Items"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-6 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Purchase Items</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Select products, enter quantities and purchase rates in PKR.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {rows.length} {rows.length === 1 ? 'item added' : 'items added'}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap min-w-[230px]">
                  Product
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Category
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Packing
                </th>
                <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-28">
                  Quantity
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-28">
                  Unit
                </th>
                <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-36">
                  Purchase Rate
                </th>
                <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-36">
                  Line Total
                </th>
                <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Remove
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {enrichedRows.map((row) => (
                <tr key={row.rowId}>
                  <td className="px-4 py-3">
                    <select
                      aria-label="Product"
                      value={row.productCode}
                      onChange={(e) => updateRow(row.rowId, { productCode: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    >
                      {products
                        .filter((p) => p.status === 'Active' || p.code === row.productCode)
                        .map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name} ({p.packing})
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                        row.prod?.category === 'Seeds'
                          ? 'bg-secondary-95 text-light-on-secondary-container'
                          : row.prod?.category === 'Fertilizers'
                            ? 'bg-primary-95 text-light-on-primary-container'
                            : 'bg-tertiary-95 text-light-on-tertiary-container'
                      }`}
                    >
                      {row.prod?.category || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-body text-body-sm text-light-on-surface whitespace-nowrap">
                    {row.prod?.packing || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) =>
                        updateRow(row.rowId, { qty: Math.max(1, Number(e.target.value)) })
                      }
                      className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label="Unit"
                      value={row.unit}
                      onChange={(e) => updateRow(row.rowId, { unit: e.target.value })}
                      className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    >
                      <option value="Bag">Bag</option>
                      <option value="Packet">Packet</option>
                      <option value="Bottle">Bottle</option>
                      <option value="Pack">Pack</option>
                      <option value="Litre">Litre</option>
                      <option value="Kg">Kg</option>
                      <option value="Unit">Unit</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      value={row.rate}
                      onChange={(e) =>
                        updateRow(row.rowId, { rate: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-full px-2.5 py-2 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
                    />
                  </td>
                  <td className="px-4 py-3 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                    {formatPKR(row.lineTotal)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={rows.length <= 1}
                      onClick={() => setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))}
                      aria-label="Remove item"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-error-95 hover:text-error-30 disabled:opacity-40 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {hasUnitMismatch && (
          <div className="mx-4 mt-3 px-4 py-2.5 rounded bg-tertiary-95 border border-harvest-amber/40 text-light-on-tertiary-container font-body text-body-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-tertiary-40">warning</span>
            <span>
              Selected unit does not match the product&apos;s base stock unit. Please verify before
              posting.
            </span>
          </div>
        )}

        <footer className="px-6 py-4 border-t border-light-outline bg-light-surface-variant flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add Product</span>
          </button>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Stock units are validated automatically per product.
          </span>
        </footer>
      </section>

      {/* Payment Information & Purchase Summary */}
      <section
        aria-label="Payment Information and Purchase Summary"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
      >
        {/* Payment Information (2/3 width) */}
        <article className="lg:col-span-2 bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5">
          <header className="border-b border-light-outline pb-3.5 flex items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Payment Information
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md ${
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
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="paid-now"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Paid Now (PKR)
              </label>
              <input
                id="paid-now"
                type="number"
                min={0}
                max={grandTotal}
                value={paidNow}
                onChange={(e) => setPaidNow(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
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
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pay-ref"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Reference (Optional)
              </label>
              <input
                id="pay-ref"
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. Receipt or bank ref..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div>
              <label
                htmlFor="pay-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Notes (Optional)
              </label>
              <input
                id="pay-notes"
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>

          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Purchase Grand Total
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(grandTotal)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Paid Now
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(paidNow)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Remaining Payable
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(remaining)}
              </span>
            </div>
          </div>
        </article>

        {/* Purchase Summary (1/3 width) */}
        <aside
          aria-label="Purchase Summary"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3.5">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Purchase Summary
            </h2>
          </header>

          <dl className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-md text-light-on-surface-variant">Subtotal</dt>
              <dd className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(subtotal)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="summary-discount"
                className="font-body text-body-sm text-light-on-surface-variant"
              >
                Discount (PKR)
              </label>
              <input
                id="summary-discount"
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value)))}
                className="w-32 px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="summary-charges"
                className="font-body text-body-sm text-light-on-surface-variant"
              >
                Additional Charges
              </label>
              <input
                id="summary-charges"
                type="number"
                min={0}
                value={otherCharges}
                onChange={(e) => setOtherCharges(Math.max(0, Number(e.target.value)))}
                className="w-32 px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="pt-3 border-t border-light-outline flex flex-col gap-1">
              <dt className="font-label text-label-md text-light-on-surface-variant">Grand Total</dt>
              <dd className="font-metric text-metric-lg text-light-primary tabular-nums">
                {formatPKR(grandTotal)}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      {/* Notes */}
      <section
        aria-label="Additional Notes"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-3"
      >
        <label htmlFor="purchase-notes" className="font-headline text-headline-sm text-light-on-surface">
          Notes (Optional)
        </label>
        <textarea
          id="purchase-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add any additional information about this purchase..."
          className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
        />
      </section>

      {/* Bottom Action Bar */}
      <footer className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-light-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-light-primary">info</span>
          <span className="font-body text-body-sm">
            Posting this purchase will update product stock and the supplier&apos;s khata.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/purchases"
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
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Save &amp; Post Purchase</span>
          </button>
        </div>
      </footer>

      {/* Add New Supplier Modal */}
      <Modal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Add New Supplier"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddSupplier} className="flex flex-col gap-4" noValidate>
          {supErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {supErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-sup-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Supplier Name <span className="text-error-30">*</span>
              </label>
              <input
                id="new-sup-name"
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="e.g. Kissan Agri Traders"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="new-sup-contact"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Contact Person
              </label>
              <input
                id="new-sup-contact"
                type="text"
                value={supContact}
                onChange={(e) => setSupContact(e.target.value)}
                placeholder="e.g. Mian Tariq"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-sup-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="new-sup-phone"
                type="tel"
                required
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder="0300-0000000"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="new-sup-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Status
              </label>
              <select
                id="new-sup-status"
                value={supStatus}
                onChange={(e) => setSupStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label
              htmlFor="new-sup-addr"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              City / Mandi Address <span className="text-error-30">*</span>
            </label>
            <input
              id="new-sup-addr"
              type="text"
              required
              value={supAddress}
              onChange={(e) => setSupAddress(e.target.value)}
              placeholder="e.g. Grain Market Road, Okara"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div>
            <label
              htmlFor="new-sup-notes"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Notes (Optional)
            </label>
            <textarea
              id="new-sup-notes"
              rows={2}
              value={supNotes}
              onChange={(e) => setSupNotes(e.target.value)}
              placeholder="Payment terms or remarks..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <footer className="pt-3 border-t border-light-outline flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSupplierModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Save Supplier
            </button>
          </footer>
        </form>
      </Modal>

      {/* Confirm & Post Purchase */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm & Post Purchase"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Review Again
            </button>
            <button
              type="button"
              onClick={handleConfirmPost}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Confirm &amp; Post
            </button>
          </>
        }
      >
        <p className="font-body text-body-md text-light-on-surface">
          Posting this purchase will immediately add the purchased quantities to inventory and
          update the supplier&apos;s Khata balance.
        </p>
      </Modal>
    </>
  );
};
