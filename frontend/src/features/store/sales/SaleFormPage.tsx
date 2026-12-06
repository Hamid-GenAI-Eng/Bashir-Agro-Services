import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { salesService } from '@/services/salesService';
import { stockService } from '@/services/stockService';
import { khataService } from '@/services/khataService';
import { PaymentMethod, SaleItem } from '@/types/domain';
import { formatIsoToDisplayDate, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { customerPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

interface DraftSaleRow {
  rowId: string;
  productCode: string;
  qty: number;
  unit: string;
  rate: number;
  discount: number;
}

export const SaleFormPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const isEdit = Boolean(editId);

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => khataService.listCustomers(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => stockService.listProducts(),
  });

  const { data: existingSale } = useQuery({
    queryKey: ['sale', editId],
    queryFn: () => (editId ? salesService.getById(editId) : Promise.resolve(undefined)),
    enabled: Boolean(editId),
  });

  const [selectedCustomerCode, setSelectedCustomerCode] = useState('CUS-001');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('Muhammad Aslam — 0300-1234567');
  const [saleDate, setSaleDate] = useState(() => todayIsoDate());
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<DraftSaleRow[]>([
    { rowId: 'r1', productCode: 'AGR-SD-101', qty: 5, unit: 'Bag', rate: 7100, discount: 0 },
    { rowId: 'r2', productCode: 'AGR-FT-201', qty: 10, unit: 'Bag', rate: 4650, discount: 0 },
  ]);
  const [overallDiscount, setOverallDiscount] = useState(0);
  const [receivedNow, setReceivedNow] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustStatus, setNewCustStatus] = useState<'Active' | 'Inactive'>('Active');
  const [newCustNotes, setNewCustNotes] = useState('');
  const [newCustError, setNewCustError] = useState<string | null>(null);

  useEffect(() => {
    if (existingSale) {
      setSelectedCustomerCode(existingSale.customerCode);
      setCustomerQuery(`${existingSale.customerName} — ${existingSale.customerPhone}`);
      setSaleDate(existingSale.isoDate || todayIsoDate());
      setNotes(existingSale.notes || '');
      setReceivedNow(existingSale.receivedAmount);
      setRows(
        existingSale.items.map((item, idx) => ({
          rowId: `edit-${idx}`,
          productCode: item.productCode,
          qty: item.qty,
          unit: item.unit || 'Bag',
          rate: item.rate,
          discount: item.discount,
        })),
      );
      const itemDiscSum = existingSale.items.reduce((acc, i) => acc + (i.discount || 0), 0);
      setOverallDiscount(Math.max(0, (existingSale.discount || 0) - itemDiscSum));
    }
  }, [existingSale]);

  useEffect(() => {
    if (!isEdit && customers.length > 0 && !customers.some((c) => c.code === selectedCustomerCode)) {
      const first = customers[0]!;
      setSelectedCustomerCode(first.code);
      setCustomerQuery(`${first.name} — ${first.phone}`);
    }
  }, [isEdit, customers, selectedCustomerCode]);

  useEffect(() => {
    if (!isEdit && products.length > 0) {
      setRows((prev) =>
        prev.map((row) => {
          if (products.some((p) => p.code === row.productCode)) return row;
          const first = products[0]!;
          return {
            ...row,
            productCode: first.code,
            unit: first.unit || 'Bag',
            rate: first.salePrice,
          };
        }),
      );
    }
  }, [isEdit, products]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.code === selectedCustomerCode) ?? customers[0],
    [customers, selectedCustomerCode],
  );

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.toLowerCase();
    return customers.filter(
      (c) =>
        (c.status === 'Active' || c.code === selectedCustomerCode) &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          customerQuery.includes(c.name)),
    );
  }, [customers, customerQuery, selectedCustomerCode]);

  const enrichedRows = useMemo(() => {
    return rows.map((row) => {
      const prod = products.find((p) => p.code === row.productCode);
      const gross = roundPKR(row.qty * row.rate);
      const lineTotal = Math.max(0, gross - roundPKR(row.discount));
      const exceedsStock = prod ? row.qty > prod.availableQty : false;
      return { ...row, prod, gross, lineTotal, exceedsStock };
    });
  }, [rows, products]);

  const subtotal = enrichedRows.reduce((s, r) => s + r.gross, 0);
  const totalDiscounts = enrichedRows.reduce((s, r) => s + roundPKR(r.discount), 0);
  const grandTotal = Math.max(0, subtotal - totalDiscounts - roundPKR(overallDiscount));
  const remaining = Math.max(0, grandTotal - receivedNow);
  const hasStockViolation = enrichedRows.some((r) => r.exceedsStock);

  const addRow = () => {
    const defaultProd = products[0];
    if (!defaultProd) return;
    setRows((prev) => [
      ...prev,
      {
        rowId: `r-${Date.now()}`,
        productCode: defaultProd.code,
        qty: 1,
        unit: defaultProd.unit || 'Bag',
        rate: defaultProd.salePrice,
        discount: 0,
      },
    ]);
  };

  const updateRow = (rowId: string, patch: Partial<DraftSaleRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const next = { ...r, ...patch };
        if (patch.productCode) {
          const prod = products.find((p) => p.code === patch.productCode);
          if (prod) {
            next.rate = prod.salePrice;
            next.unit = prod.unit || 'Bag';
          }
        }
        return next;
      }),
    );
  };

  const removeRow = (rowId: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const buildPayload = (status: 'Posted' | 'Draft') => {
    const items: SaleItem[] = enrichedRows.map((r, idx) => ({
      id: `SI-${Date.now()}-${idx}`,
      productCode: r.productCode,
      productName: r.prod?.name || 'Product',
      category: r.prod?.category || 'Seeds',
      packing: r.prod?.packing || '50 KG Bag',
      unit: r.unit || r.prod?.unit || 'Bags',
      qty: r.qty,
      rate: r.rate,
      discount: r.discount,
      lineTotal: r.lineTotal,
    }));

    return {
      id: editId,
      date: formatIsoToDisplayDate(saleDate),
      isoDate: saleDate,
      customerCode: selectedCustomer?.code || 'CUS-001',
      customerName: selectedCustomer?.name || 'Muhammad Aslam',
      customerPhone: selectedCustomer?.phone || '0300-1234567',
      itemsCount: items.length,
      items,
      subtotal,
      discount: totalDiscounts + roundPKR(overallDiscount),
      totalAmount: grandTotal,
      receivedAmount: Math.min(grandTotal, roundPKR(receivedNow)),
      status,
      notes: notes || reference,
    };
  };

  const validateAndOpenConfirm = () => {
    setFormError(null);
    if (!selectedCustomer) {
      setFormError('Please select a customer.');
      return;
    }
    if (enrichedRows.some((r) => r.qty <= 0)) {
      setFormError('All line items must have quantity greater than zero.');
      return;
    }
    if (receivedNow > grandTotal) {
      setFormError('Received amount cannot exceed the Grand Total.');
      return;
    }
    if (hasStockViolation) {
      setFormError(
        'Requested quantity exceeds available stock for one or more products. Record a Store Purchase or lower the sale quantity.',
      );
      return;
    }
    setConfirmModalOpen(true);
  };

  const handleSaveDraft = async () => {
    try {
      await salesService.save(buildPayload('Draft'));
      await queryClient.invalidateQueries();
      showToast('Sale saved as Draft', 'success');
      navigate('/sales');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save sale draft');
    }
  };

  const handleConfirmPost = async () => {
    try {
      await salesService.save(buildPayload('Posted'));
      await queryClient.invalidateQueries();
      setConfirmModalOpen(false);
      showToast('Sale posted! Inventory and Customer Khata updated.', 'success');
      navigate('/sales');
    } catch (err) {
      setConfirmModalOpen(false);
      setFormError(err instanceof Error ? err.message : 'Unable to post sale');
    }
  };

  const handleAddCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewCustError(null);
    const parsed = customerPartySchema.safeParse({
      name: newCustName,
      phone: newCustPhone,
      address: newCustAddress,
      openingBalance: 0,
      openingAaratBalance: 0,
      status: newCustStatus,
      notes: newCustNotes,
    });
    if (!parsed.success) {
      setNewCustError(parsed.error.issues[0]?.message || 'Invalid customer details');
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
      setSelectedCustomerCode(created.code);
      setCustomerQuery(`${created.name} — ${created.phone}`);
      setNewCustomerOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setNewCustStatus('Active');
      setNewCustNotes('');
      showToast('New customer saved and selected', 'success');
    } catch (err) {
      setNewCustError(err instanceof Error ? err.message : 'Unable to save customer');
    }
  };

  const payStatus =
    receivedNow === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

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
              {isEdit ? `Edit Sale — ${editId}` : 'Create New Sale'}
            </h1>
            {isEdit && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-label text-label-md">
                {existingSale?.status || 'Draft'}
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Create a customer sale and generate an invoice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/sales"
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
            onClick={validateAndOpenConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Save &amp; Post Sale</span>
          </button>
        </div>
      </section>

      {formError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">error</span>
          <span>{formError}</span>
        </div>
      )}

      {/* Customer Information */}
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
            onClick={() => setNewCustomerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">person_add</span>
            <span>Add New Customer</span>
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-2 relative">
            <label
              htmlFor="customer-search-input"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Customer <span className="text-error-30">*</span>
            </label>
            <div className="relative">
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                id="customer-search-input"
                type="text"
                autoComplete="off"
                value={customerQuery}
                onFocus={() => setCustomerDropdownOpen(true)}
                onChange={(e) => {
                  setCustomerQuery(e.target.value);
                  setCustomerDropdownOpen(true);
                }}
                placeholder="Search customer by name or phone..."
                className="w-full pl-9 pr-9 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
              <button
                type="button"
                onClick={() => setCustomerDropdownOpen((v) => !v)}
                aria-label="Toggle customer list"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">expand_more</span>
              </button>
            </div>
            {customerDropdownOpen && (
              <div
                role="listbox"
                className="absolute z-30 left-0 right-0 mt-1 bg-light-surface border border-light-outline rounded-md shadow-sm max-h-60 overflow-y-auto divide-y divide-light-outline"
              >
                {filteredCustomers.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      setSelectedCustomerCode(c.code);
                      setCustomerQuery(`${c.name} — ${c.phone}`);
                      setCustomerDropdownOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-light-surface-variant flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <p className="font-label text-label-md text-light-on-surface">{c.name}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {c.phone} • {c.address}
                      </p>
                    </div>
                    <span className="font-label text-label-sm text-tertiary-40 tabular-nums">
                      {formatPKR(c.storeBalance + c.aaratBalance)}
                    </span>
                  </button>
                ))}
              </div>
            )}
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
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>

          <div>
            <label
              htmlFor="invoice-number"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Invoice Number
            </label>
            <input
              id="invoice-number"
              type="text"
              readOnly
              value={editId || 'Auto-generated'}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-headline text-headline-sm tabular-nums cursor-default"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-4">
            <label
              htmlFor="sale-reference"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Reference (Optional)
            </label>
            <input
              id="sale-reference"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. Rabi wheat sowing order or gate pass no."
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
        </div>

        {selectedCustomer && (
          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Customer Name
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {selectedCustomer.name}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Phone Number
              </span>
              <span className="font-body text-body-md text-light-on-surface tabular-nums">
                {selectedCustomer.phone}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Address
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {selectedCustomer.address}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Current Outstanding Balance
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(selectedCustomer.storeBalance + selectedCustomer.aaratBalance)}
              </span>
            </div>
            <div className="flex sm:justify-end">
              <Link
                to={`/customers-khata/${selectedCustomer.code}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline font-label text-label-md text-light-primary hover:bg-primary-99 whitespace-nowrap"
              >
                <span>View Customer Khata</span>
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Sale Items */}
      <section
        aria-label="Sale Items"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-6 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Sale Items</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Search products by name or code, verify available stock, and enter quantities and rates in PKR.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {rows.length} items added
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-5 pr-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap min-w-[185px]">
                  Product
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Category
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Packing
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Available Stock
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-20">
                  Quantity
                </th>
                <th className="px-2.5 py-3 font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-24">
                  Unit
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-24">
                  Sale Rate
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-20">
                  Discount
                </th>
                <th className="px-2.5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap w-28">
                  Line Total
                </th>
                <th className="pl-2.5 pr-5 py-3 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Remove
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {enrichedRows.map((row) => (
                <tr key={row.rowId} className={row.exceedsStock ? 'bg-error-95/30' : ''}>
                  <td className="pl-5 pr-2.5 py-3">
                    <select
                      aria-label="Product"
                      value={row.productCode}
                      onChange={(e) => updateRow(row.rowId, { productCode: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                    >
                      {products
                        .filter((p) => p.status === 'Active' || p.code === row.productCode)
                        .map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name} ({p.code})
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="px-2.5 py-3 whitespace-nowrap">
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
                  <td className="px-2.5 py-3 font-body text-body-sm text-light-on-surface whitespace-nowrap">
                    {row.prod?.packing || '-'}
                  </td>
                  <td className="px-2.5 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md tabular-nums ${
                        row.exceedsStock
                          ? 'bg-error-95 text-error-30'
                          : (row.prod?.availableQty ?? 0) <= 20
                            ? 'bg-tertiary-95 text-light-on-tertiary-container'
                            : 'bg-secondary-95 text-light-on-secondary-container'
                      }`}
                    >
                      {row.prod?.availableQty ?? 0} {row.prod?.unit || ''}
                    </span>
                  </td>
                  <td className="px-2.5 py-3">
                    <input
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) =>
                        updateRow(row.rowId, { qty: Math.max(0, Number(e.target.value)) })
                      }
                      className={`w-20 px-2 py-1.5 rounded border text-right font-body text-body-sm tabular-nums ${
                        row.exceedsStock
                          ? 'bg-error-95 border-error text-error-30'
                          : 'bg-light-surface-variant border-light-outline text-light-on-surface'
                      }`}
                    />
                    {row.exceedsStock && (
                      <span className="block mt-1 font-label text-label-sm text-error-30 text-right">
                        Max {row.prod?.availableQty ?? 0}
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-3">
                    <select
                      aria-label="Unit"
                      value={row.unit}
                      onChange={(e) => updateRow(row.rowId, { unit: e.target.value })}
                      className="w-full px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                    >
                      <option value="Bag">Bag</option>
                      <option value="Bags">Bags</option>
                      <option value="Packet">Packet</option>
                      <option value="Bottle">Bottle</option>
                      <option value="KG">KG</option>
                      <option value="Pack">Pack</option>
                    </select>
                  </td>
                  <td className="px-2.5 py-3">
                    <input
                      type="number"
                      min={0}
                      value={row.rate}
                      onChange={(e) =>
                        updateRow(row.rowId, { rate: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-24 px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                    />
                  </td>
                  <td className="px-2.5 py-3">
                    <input
                      type="number"
                      min={0}
                      value={row.discount}
                      onChange={(e) =>
                        updateRow(row.rowId, { discount: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-20 px-2 py-1.5 rounded bg-light-surface-variant border border-light-outline text-right font-body text-body-sm tabular-nums"
                    />
                  </td>
                  <td className="px-2.5 py-3 text-right font-headline text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
                    {formatPKR(row.lineTotal)}
                  </td>
                  <td className="pl-2.5 pr-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.rowId)}
                      disabled={rows.length <= 1}
                      aria-label="Remove item"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:text-error-30 hover:bg-error-95 disabled:opacity-40 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {hasStockViolation && (
          <div className="mx-4 mt-3 px-4 py-3 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">warning</span>
            <span>
              Requested quantity exceeds available stock for one or more products. Record a Store
              Purchase or reduce sale quantity before posting.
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
            <span>Add Product</span>
          </button>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Available stock is checked live before posting.
          </span>
        </footer>
      </section>

      {/* Payment & Summary */}
      <section
        aria-label="Payment Information and Sale Summary"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
      >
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
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="received-now"
                  className="block font-label text-label-lg text-light-on-surface"
                >
                  Received Now (PKR)
                </label>
                <button
                  type="button"
                  onClick={() => setReceivedNow(grandTotal)}
                  className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                >
                  Full Amount
                </button>
              </div>
              <input
                id="received-now"
                type="number"
                min={0}
                value={receivedNow}
                onChange={(e) => setReceivedNow(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
              {receivedNow > grandTotal && (
                <p className="mt-1 font-body text-body-sm text-error-30">
                  Received amount cannot exceed the Grand Total.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="pay-method"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Payment Method <span className="text-error-30">*</span>
              </label>
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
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
                placeholder="e.g. Receipt # or bank ref..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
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
                {formatPKR(grandTotal)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Received Now
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(receivedNow)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Remaining Receivable
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(remaining)}
              </span>
            </div>
          </div>
        </article>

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
                {formatPKR(subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-sm text-light-on-surface-variant">
                Total Item Discounts
              </dt>
              <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                - {formatPKR(totalDiscounts)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="overall-discount"
                className="font-body text-body-sm text-light-on-surface-variant"
              >
                Additional Discount (PKR)
              </label>
              <input
                id="overall-discount"
                type="number"
                min={0}
                value={overallDiscount}
                onChange={(e) => setOverallDiscount(Math.max(0, Number(e.target.value)))}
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
        <label htmlFor="sale-notes" className="font-headline text-headline-sm text-light-on-surface">
          Notes (Optional)
        </label>
        <textarea
          id="sale-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add any additional information about this sale..."
          className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
        />
      </section>

      {/* Bottom Action Bar */}
      <footer className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-light-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-light-primary">info</span>
          <span className="font-body text-body-sm">
            Posting this sale will reduce product stock and update the customer&apos;s khata.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/sales"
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
            onClick={validateAndOpenConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Save &amp; Post Sale</span>
          </button>
        </div>
      </footer>

      {/* Add New Customer Modal */}
      <Modal
        open={newCustomerOpen}
        onClose={() => setNewCustomerOpen(false)}
        title="Add New Customer"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddCustomerSubmit} className="flex flex-col gap-4" noValidate>
          {newCustError && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {newCustError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Customer Name <span className="text-error-30">*</span>
              </label>
              <input
                type="text"
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="e.g. Tariq Mahmood"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1">
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                type="tel"
                required
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                City / Mandi Address <span className="text-error-30">*</span>
              </label>
              <input
                type="text"
                required
                value={newCustAddress}
                onChange={(e) => setNewCustAddress(e.target.value)}
                placeholder="e.g. Chak 18 SB, Sargodha"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
                Status
              </label>
              <select
                value={newCustStatus}
                onChange={(e) => setNewCustStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-label text-label-lg text-light-on-surface mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={newCustNotes}
              onChange={(e) => setNewCustNotes(e.target.value)}
              placeholder="Credit terms or buyer remarks..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewCustomerOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm & Post Modal */}
      <Modal
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title="Confirm & Post Sale"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Back to Edit
            </button>
            <button
              type="button"
              onClick={handleConfirmPost}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>Confirm &amp; Post</span>
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Posting <span className="font-label text-label-lg text-light-on-surface">{editId || 'INV-0086'}</span>{' '}
            will reduce sold product stock, update{' '}
            <span className="font-label text-label-lg text-light-on-surface">{selectedCustomer?.name}</span>
            &apos;s khata, and record any payment received.
          </p>
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Grand Total
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(grandTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Received Now
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(receivedNow)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Remaining Receivable
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(remaining)}
              </span>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
};
