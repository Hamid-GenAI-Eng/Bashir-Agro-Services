import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { farmerPartySchema } from '@/lib/validators';
import { todayIsoDate } from '@/lib/formatters';
import { useToast } from '@/contexts/ToastContext';

export const FarmerFormPage: React.FC = () => {
  const { code: editCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const isEdit = Boolean(editCode);

  const { data: existing } = useQuery({
    queryKey: ['farmer', editCode],
    queryFn: () => (editCode ? aaratService.getFarmer(editCode) : Promise.resolve(undefined)),
    enabled: Boolean(editCode),
  });

  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [farmerCode] = useState(editCode || 'Auto-generated');
  const [phone, setPhone] = useState('');
  const [cnic, setCnic] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [village, setVillage] = useState('');
  const [tehsil, setTehsil] = useState('Okara');
  const [notes, setNotes] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [asOfDate, setAsOfDate] = useState(() => todayIsoDate());
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setFatherName(existing.fatherName || '');
      setPhone(existing.phone);
      setCnic(existing.cnic || '');
      setStatus(existing.status);
      setVillage(existing.village);
      setTehsil(existing.tehsil || 'Okara');
      setOpeningBalance(String(existing.openingBalance));
      setNotes(existing.notes || '');
    }
  }, [existing]);

  const handleSave = async (andAnother: boolean) => {
    setErrMsg(null);
    const parsed = farmerPartySchema.safeParse({
      name,
      fatherName,
      cnic,
      phone,
      village,
      tehsil,
      openingBalance,
      status,
      notes,
    });
    if (!parsed.success) {
      setErrMsg(parsed.error.issues[0]?.message || 'Please check farmer details');
      return;
    }
    try {
      await aaratService.saveFarmer({
        code: editCode,
        name: parsed.data.name,
        ...(parsed.data.fatherName ? { fatherName: parsed.data.fatherName } : {}),
        ...(parsed.data.cnic ? { cnic: parsed.data.cnic } : {}),
        phone: parsed.data.phone,
        village: parsed.data.village,
        ...(parsed.data.tehsil ? { tehsil: parsed.data.tehsil } : {}),
        openingBalance: parsed.data.openingBalance,
        ...(!isEdit && parsed.data.openingBalance > 0 ? { openingDate: asOfDate } : {}),
        status: parsed.data.status,
        notes: parsed.data.notes,
      });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save farmer profile');
      return;
    }
    await queryClient.invalidateQueries();
    if (andAnother) {
      setName('');
      setFatherName('');
      setPhone('');
      setCnic('');
      setVillage('');
      setOpeningBalance('0');
      setNotes('');
      showToast('Farmer profile created! Ready for next farmer.', 'success');
    } else {
      showToast(
        isEdit
          ? 'Farmer profile updated successfully!'
          : 'New farmer profile saved and Khata initialized!',
        'success',
      );
      navigate('/aarat/farmers');
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
      {/* Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-3">
          <Link
            to="/aarat/farmers"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 self-start transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Farmers Khata</span>
          </Link>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
                {isEdit ? 'Edit Farmer' : 'Add New Farmer'}
              </h1>
              {isEdit && (
                <span className="px-2.5 py-0.5 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
                  Editing · {editCode}
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEdit
                ? 'Update farmer identity, phone number, or village address.'
                : 'Register a farmer account for Aarat commodity purchases and settlements.'}
            </p>
          </div>
        </div>
      </header>

      {errMsg && (
        <div className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
          {errMsg}
        </div>
      )}

      <form
        id="add-farmer-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(false);
        }}
        className="flex flex-col gap-6"
        noValidate
      >
        {/* Section A: Farmer Identity & Contact */}
        <section
          aria-label="Farmer Identity"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Farmer Identity &amp; Contact
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Maintain unique farmer profiles to avoid duplicate Aarat Khata accounts.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-name" className="font-label text-label-lg text-light-on-surface">
                Farmer Name <span className="text-error-30">*</span>
              </label>
              <input
                id="frm-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Haji Boota"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-father" className="font-label text-label-lg text-light-on-surface">
                Father / Guardian Name (Optional)
              </label>
              <input
                id="frm-father"
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="e.g. S/O Haji Karam Din"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-code" className="font-label text-label-lg text-light-on-surface">
                Farmer Code
              </label>
              <input
                id="frm-code"
                type="text"
                value={editCode || farmerCode}
                readOnly
                className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-label text-label-lg tabular-nums cursor-default"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-phone" className="font-label text-label-lg text-light-on-surface">
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="frm-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-cnic" className="font-label text-label-lg text-light-on-surface">
                CNIC (Optional)
              </label>
              <input
                id="frm-cnic"
                type="text"
                value={cnic}
                onChange={(e) => setCnic(e.target.value)}
                placeholder="35302-1234567-1"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-status" className="font-label text-label-lg text-light-on-surface">
                Account Status
              </label>
              <select
                id="frm-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
        </section>

        {/* Section B: Village & Location Details */}
        <section
          aria-label="Address and Notes"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Village &amp; Location Details
            </h2>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-village" className="font-label text-label-lg text-light-on-surface">
                Village / Chak <span className="text-error-30">*</span>
              </label>
              <input
                id="frm-village"
                type="text"
                required
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="e.g. Chak 18/GD"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="frm-tehsil" className="font-label text-label-lg text-light-on-surface">
                Tehsil / District
              </label>
              <input
                id="frm-tehsil"
                type="text"
                value={tehsil}
                onChange={(e) => setTehsil(e.target.value)}
                placeholder="e.g. Okara / Depalpur"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="frm-notes" className="font-label text-label-lg text-light-on-surface">
                Notes (Optional)
              </label>
              <textarea
                id="frm-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Primary crops (e.g. Basmati Paddy, Wheat), settlement preference..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
        </section>

        {/* Section C: Opening Balance (Add Mode) or Ledger Guard (Edit Mode) */}
        {!isEdit ? (
          <section
            aria-label="Opening Balance"
            className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
          >
            <header className="pb-3 border-b border-light-outline flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Opening Khata Balance
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Optional brought-forward payable balance recorded as an initial opening ledger
                  entry.
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-md">
                Opening Entry
              </span>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="open-bal" className="font-label text-label-lg text-light-on-surface">
                  Opening Payable (PKR)
                </label>
                <input
                  id="open-bal"
                  type="number"
                  min={0}
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="open-dir" className="font-label text-label-lg text-light-on-surface">
                  Balance Type
                </label>
                <input
                  id="open-dir"
                  type="text"
                  value="Payable to Farmer"
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded bg-light-background border border-light-outline text-light-on-surface-variant font-body text-body-md cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="open-date" className="font-label text-label-lg text-light-on-surface">
                  As-Of Date
                </label>
                <input
                  id="open-date"
                  type="date"
                  value={asOfDate}
                  onChange={(e) => setAsOfDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
                />
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-tertiary-95 border border-harvest-amber/40 rounded-md p-5 flex items-start gap-3">
            <span className="material-symbols-outlined text-[20px] text-tertiary-40 mt-0.5">
              lock
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-headline text-headline-sm text-light-on-tertiary-container">
                Khata Balance Protected During Profile Edit
              </span>
              <p className="font-body text-body-sm text-light-on-tertiary-container">
                Updating farmer contact details never edits ledger balances directly. Use{' '}
                <strong>Make Payment</strong> or an Adjustment entry on Farmer Khata Details.
              </p>
            </div>
          </section>
        )}

        {/* Form Actions */}
        <footer className="flex flex-wrap items-center justify-end gap-3 pt-2 pb-6">
          <Link
            to="/aarat/farmers"
            className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg"
          >
            Cancel
          </Link>
          {!isEdit && (
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-lg cursor-pointer"
            >
              Save &amp; Add Another
            </button>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg cursor-pointer"
          >
            Save Farmer
          </button>
        </footer>
      </form>
    </div>
  );
};
