import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { khataService } from '@/services/khataService';
import { formatPKR, todayIsoDate } from '@/lib/formatters';
import { supplierPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { RowContextMenu } from '@/components/ui/RowContextMenu';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';

export const SuppliersKhataPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'outstanding' | 'zero'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [addOpen, setAddOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newContactPerson, setNewContactPerson] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newOpening, setNewOpening] = useState('0');
  const [newOpeningDate, setNewOpeningDate] = useState(() => todayIsoDate());
  const [newStatus, setNewStatus] = useState<'Active' | 'Inactive'>('Active');
  const [newNotes, setNewNotes] = useState('');
  const [addErr, setAddErr] = useState<string | null>(null);

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => khataService.listSuppliers(),
  });

  const summary = useMemo(() => {
    const totalPayables = suppliers.reduce((s, sup) => s + sup.currentBalance, 0);
    const withBalance = suppliers.filter((s) => s.currentBalance > 0).length;
    const settled = suppliers.filter((s) => s.currentBalance === 0).length;
    return { total: suppliers.length, totalPayables, withBalance, settled };
  }, [suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      const okQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        s.code.toLowerCase().includes(q);
      const okBal =
        balanceFilter === 'all' ||
        (balanceFilter === 'outstanding' ? s.currentBalance > 0 : s.currentBalance === 0);
      const okSt = statusFilter === 'all' || s.status === statusFilter;
      const okDt = !dateFilter || s.isoDate === dateFilter;
      return okQ && okBal && okSt && okDt;
    });
  }, [suppliers, search, balanceFilter, statusFilter, dateFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddErr(null);
    const parsed = supplierPartySchema.safeParse({
      name: newName,
      contactPerson: newContactPerson,
      phone: newPhone,
      address: newAddress,
      openingBalance: newOpening,
      status: newStatus,
      notes: newNotes,
    });
    if (!parsed.success) {
      setAddErr(parsed.error.issues[0]?.message || 'Invalid supplier details');
      return;
    }
    try {
      await khataService.addSupplier({
        name: parsed.data.name,
        ...(parsed.data.contactPerson ? { contactPerson: parsed.data.contactPerson } : {}),
        phone: parsed.data.phone,
        address: parsed.data.address,
        openingBalance: parsed.data.openingBalance,
        ...(parsed.data.openingBalance > 0 ? { openingDate: newOpeningDate } : {}),
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
    } catch (err) {
      setAddErr(err instanceof Error ? err.message : 'Unable to save supplier');
      return;
    }
    await queryClient.invalidateQueries();
    setAddOpen(false);
    setNewName('');
    setNewContactPerson('');
    setNewPhone('');
    setNewAddress('');
    setNewOpening('0');
    setNewStatus('Active');
    setNewNotes('');
    showToast('Supplier added to Khata list!', 'success');
  };

  return (
    <>
      {/* Page Header */}
      <section
        aria-label="Suppliers Khata Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Suppliers Khata</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage supplier accounts, outstanding payables and transaction history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 whitespace-nowrap transition-colors duration-state-change cursor-pointer self-start"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span className="font-label text-label-lg">Add Supplier</span>
        </button>
      </section>

      {/* Summary Cards (4 Compact Cards) */}
      <section
        aria-label="Supplier Summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Total Suppliers
            </span>
            <div className="w-8 h-8 rounded bg-primary-95 text-light-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">storefront</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.total}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Registered suppliers
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-harvest-amber/50 rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Total Payable
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-tertiary-40 tabular-nums">
              {formatPKR(summary.totalPayables)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Outstanding across suppliers
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Suppliers with Outstanding
            </span>
            <div className="w-8 h-8 rounded bg-tertiary-95 text-light-on-tertiary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">pending_actions</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-surface tabular-nums">
              {summary.withBalance}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Pending payable balance
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface border border-light-outline rounded-md p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
              Suppliers with Zero Balance
            </span>
            <div className="w-8 h-8 rounded bg-secondary-95 text-light-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-metric text-metric-lg text-light-on-secondary-container tabular-nums">
              {summary.settled}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Fully settled accounts
            </span>
          </div>
        </article>
      </section>

      {/* Search and Filters */}
      <section
        aria-label="Search and Filters"
        className="bg-light-surface border border-light-outline rounded-md p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3"
      >
        <div className="relative flex-1 min-w-[240px] xl:max-w-sm">
          <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, or code..."
            className="w-full pl-9 pr-4 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by balance"
            value={balanceFilter}
            onChange={(e) => {
              setBalanceFilter(e.target.value as 'all' | 'outstanding' | 'zero');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          >
            <option value="all">All Suppliers</option>
            <option value="outstanding">Outstanding</option>
            <option value="zero">Zero Balance</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'Active' | 'Inactive');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by last transaction date"
            className="px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
          />

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setBalanceFilter('all');
              setStatusFilter('all');
              setDateFilter('');
              setPage(1);
            }}
            className="px-3 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-variant font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      </section>

      {/* Supplier Data Table */}
      <section
        aria-label="Suppliers Table"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="pl-6 pr-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Supplier
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Phone
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Opening Balance
                </th>
                <th className="px-3 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Current Balance
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Last Transaction
                </th>
                <th className="px-3 py-3.5 font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="pl-3 pr-6 py-3.5 text-right font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center font-body text-body-md text-light-on-surface-variant"
                  >
                    No suppliers match your current filters.
                  </td>
                </tr>
              ) : (
                paged.map((s) => (
                  <tr
                    key={s.code}
                    onClick={() => navigate(`/suppliers-khata/${s.code}`)}
                    className="hover:bg-light-surface-variant/60 transition-colors duration-state-change cursor-pointer"
                  >
                    <td className="pl-6 pr-3 py-3.5 whitespace-nowrap">
                      <Link
                        to={`/suppliers-khata/${s.code}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="w-9 h-9 rounded-full bg-primary-95 text-light-on-primary-container font-headline text-headline-sm flex items-center justify-center shrink-0">
                          {s.initials}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface group-hover:text-light-primary">
                            {s.name}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {s.code}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 font-body text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {s.phone}
                    </td>
                    <td className="px-3 py-3.5 text-right font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatPKR(s.openingBalance)}
                    </td>
                    <td
                      className={`px-3 py-3.5 text-right font-headline text-headline-sm tabular-nums whitespace-nowrap ${
                        s.currentBalance > 0
                          ? 'text-tertiary-40'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {formatPKR(s.currentBalance)}
                    </td>
                    <td className="px-3 py-3.5 font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {s.lastTx}
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      {s.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-95 text-light-on-secondary-container font-label text-label-md">
                          <span className="w-1.5 h-1.5 rounded-full bg-agriculture-green" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-light-surface-variant border border-light-outline text-light-on-surface-variant font-label text-label-md">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td
                      className="pl-3 pr-6 py-3.5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <RowContextMenu
                        ariaLabel={`More actions for ${s.name}`}
                        items={[
                          {
                            icon: 'menu_book',
                            label: 'View Khata',
                            onClick: () => navigate(`/suppliers-khata/${s.code}`),
                          },
                          {
                            icon: 'payments',
                            label: 'Make Payment',
                            onClick: () =>
                              navigate(`/suppliers-khata/${s.code}`, { state: { openPay: true } }),
                          },
                          {
                            icon: 'shopping_bag',
                            label: 'View Purchases',
                            onClick: () => navigate('/purchases'),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          totalItems={filtered.length}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="suppliers"
        />
      </section>

      {/* Add Supplier Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Supplier"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddSupplier} className="flex flex-col gap-4" noValidate>
          {addErr && (
            <div className="px-3 py-2 rounded bg-error-95 text-error-30 font-body text-body-sm">
              {addErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-sup-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Supplier / Company Name <span className="text-error-30">*</span>
              </label>
              <input
                id="new-sup-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Bayer CropScience"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
            <div>
              <label
                htmlFor="new-sup-contact"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Contact Person (Optional)
              </label>
              <input
                id="new-sup-contact"
                type="text"
                value={newContactPerson}
                onChange={(e) => setNewContactPerson(e.target.value)}
                placeholder="e.g. Mian Tariq"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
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
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0300-0000000"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
            <div>
              <label
                htmlFor="new-sup-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Account Status
              </label>
              <select
                id="new-sup-status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label
              htmlFor="new-sup-address"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              City / Mandi Address <span className="text-error-30">*</span>
            </label>
            <input
              id="new-sup-address"
              type="text"
              required
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="e.g. Grain Market Road, Okara"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-sup-opening"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Opening Balance (PKR)
              </label>
              <input
                id="new-sup-opening"
                type="number"
                min={0}
                value={newOpening}
                onChange={(e) => setNewOpening(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
            <div>
              <label
                htmlFor="new-sup-open-date"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Opening Balance As-Of Date
              </label>
              <input
                id="new-sup-open-date"
                type="date"
                value={newOpeningDate}
                onChange={(e) => setNewOpeningDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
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
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Products supplied, payment terms..."
              className="w-full px-3.5 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
            >
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
