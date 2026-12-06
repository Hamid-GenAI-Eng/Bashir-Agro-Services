import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aaratService } from '@/services/aaratService';
import { AaratDeduction } from '@/types/domain';
import { formatIsoToDisplayDate, formatNumber, formatPKR, roundPKR, todayIsoDate } from '@/lib/formatters';
import { farmerPartySchema } from '@/lib/validators';
import { useToast } from '@/contexts/ToastContext';
import { Modal } from '@/components/ui/Modal';

export const AaratPurchaseFormPage: React.FC = () => {
  const { id: editId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers'],
    queryFn: () => aaratService.listFarmers(),
  });

  const { data: commodities = [] } = useQuery({
    queryKey: ['commodities'],
    queryFn: () => aaratService.listCommodities(),
  });

  const { data: existing } = useQuery({
    queryKey: ['aarat-purchase', editId],
    queryFn: () => (editId ? aaratService.getPurchase(editId) : Promise.resolve(undefined)),
    enabled: Boolean(editId),
  });

  const [farmerCode, setFarmerCode] = useState('FRM-001');
  const [commodityCode, setCommodityCode] = useState('CMD-101');
  const [purchaseDate, setPurchaseDate] = useState(() => todayIsoDate());
  const [vehicleRef, setVehicleRef] = useState('OKR-4412');
  const [lotRef, setLotRef] = useState('');
  const [weightUnit, setWeightUnit] = useState<'Mann' | 'KG' | 'Ton'>('Mann');
  const [kgPerMann, setKgPerMann] = useState(40);
  const [rateBasis, setRateBasis] = useState<'Mann' | 'KG' | '100KG'>('Mann');
  const [agreedRate, setAgreedRate] = useState(4200);
  const [grossWeightInput, setGrossWeightInput] = useState(128.5);
  const [tareWeightInput, setTareWeightInput] = useState(3.5);
  const [paidNow, setPaidNow] = useState(0);
  const [payMethod, setPayMethod] = useState('Cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [deductions, setDeductions] = useState<AaratDeduction[]>([
    { id: 'd1', type: 'Commission (Arhat)', description: '2.0% standard arhat fee', amount: 10500 },
    { id: 'd2', type: 'Loading / Palledari', description: '125 Mann @ PKR 26/Mann', amount: 3250 },
    { id: 'd3', type: 'Moisture / Quality', description: '1.2% moisture adjustment', amount: 2000 },
  ]);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [farmerModalOpen, setFarmerModalOpen] = useState(false);
  const [fName, setFName] = useState('');
  const [fFatherName, setFFatherName] = useState('');
  const [fCnic, setFCnic] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fVillage, setFVillage] = useState('');
  const [fTehsil, setFTehsil] = useState('Okara');
  const [fStatus, setFStatus] = useState<'Active' | 'Inactive'>('Active');
  const [fNotes, setFNotes] = useState('');
  const [fErr, setFErr] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setFarmerCode(existing.farmerCode);
      setCommodityCode(existing.commodityCode);
      setPurchaseDate(existing.isoDate || todayIsoDate());
      setVehicleRef(existing.vehicleRef || '');
      setLotRef(existing.lotRef || '');
      setWeightUnit('Mann');
      setKgPerMann(40);
      setRateBasis('Mann');
      setAgreedRate(existing.ratePer40Kg);
      setGrossWeightInput(existing.grossWeightKg / 40);
      setTareWeightInput(existing.bardanaKg / 40);
      setDeductions(existing.deductions);
      setPaidNow(existing.paidAmount);
      setPayNotes(existing.notes || '');
    }
  }, [existing]);

  useEffect(() => {
    if (!editId && farmers.length > 0 && !farmers.some((f) => f.code === farmerCode)) {
      setFarmerCode(farmers[0]!.code);
    }
  }, [editId, farmers, farmerCode]);

  useEffect(() => {
    if (!editId && commodities.length > 0 && !commodities.some((c) => c.code === commodityCode)) {
      setCommodityCode(commodities[0]!.code);
    }
  }, [editId, commodities, commodityCode]);

  const selectedFarmer = useMemo(
    () => farmers.find((f) => f.code === farmerCode) ?? farmers[0],
    [farmers, farmerCode],
  );
  const selectedCommodity = useMemo(
    () => commodities.find((c) => c.code === commodityCode) ?? commodities[0],
    [commodities, commodityCode],
  );

  const netWeightInput = Math.max(0, grossWeightInput - tareWeightInput);
  const weightInvalid = tareWeightInput >= grossWeightInput;

  const toKgFactor = weightUnit === 'Mann' ? kgPerMann : weightUnit === 'Ton' ? 1000 : 1;
  const grossWeightKg = Math.round(grossWeightInput * toKgFactor * 100) / 100;
  const bardanaKg = Math.round(tareWeightInput * toKgFactor * 100) / 100;
  const netWeightKg = Math.max(0, Math.round((grossWeightKg - bardanaKg) * 100) / 100);
  const netMann = Math.round((netWeightKg / kgPerMann) * 100) / 100;

  const grossAmount = useMemo(() => {
    if (rateBasis === 'Mann') return roundPKR(netMann * agreedRate);
    if (rateBasis === 'KG') return roundPKR(netWeightKg * agreedRate);
    return roundPKR((netWeightKg / 100) * agreedRate);
  }, [rateBasis, netMann, netWeightKg, agreedRate]);

  const totalDeductions = deductions.reduce((s, d) => s + roundPKR(d.amount), 0);
  const netPayable = Math.max(0, grossAmount - totalDeductions);
  const effectivePaid = Math.min(netPayable, roundPKR(paidNow));
  const remaining = Math.max(0, netPayable - effectivePaid);
  const payStatus =
    effectivePaid === 0 ? 'Unpaid' : remaining === 0 ? 'Paid' : 'Partially Paid';

  const buildPayload = (status: 'Posted' | 'Draft') => ({
    id: editId,
    date: formatIsoToDisplayDate(purchaseDate),
    isoDate: purchaseDate,
    farmerCode: selectedFarmer?.code || 'FRM-001',
    farmerName: selectedFarmer?.name || 'Haji Boota',
    village: selectedFarmer?.village || 'Chak 18/GD, Okara',
    phone: selectedFarmer?.phone || '0300-4455661',
    commodityCode: selectedCommodity?.code || 'CMD-101',
    commodityName: selectedCommodity?.name || 'Super Basmati Paddy',
    grossWeightKg,
    bardanaKg,
    netWeightKg,
    ratePer40Kg:
      rateBasis === 'Mann'
        ? roundPKR(agreedRate)
        : rateBasis === 'KG'
          ? roundPKR(agreedRate * kgPerMann)
          : roundPKR((agreedRate / 100) * kgPerMann),
    grossAmount,
    deductions,
    paidAmount: effectivePaid,
    status,
    vehicleRef: vehicleRef.trim() || undefined,
    lotRef: lotRef.trim() || undefined,
    notes: [payMethod, payRef, payNotes].filter(Boolean).join(' · ') || undefined,
  });

  const handleSaveDraft = async () => {
    try {
      await aaratService.savePurchase(buildPayload('Draft'));
      await queryClient.invalidateQueries();
      showToast('Aarat purchase saved as Draft', 'success');
      navigate('/aarat/purchases');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save Aarat purchase draft', 'error');
    }
  };

  const handleConfirmPost = async () => {
    try {
      const saved = await aaratService.savePurchase(buildPayload('Posted'));
      await queryClient.invalidateQueries();
      setConfirmOpen(false);
      showToast('Aarat Purchase posted! Commodity Stock and Farmer Khata updated.', 'success');
      navigate(`/aarat/purchases/${saved.id}`);
    } catch (err) {
      setConfirmOpen(false);
      showToast(err instanceof Error ? err.message : 'Unable to post Aarat purchase', 'error');
    }
  };

  const handleAddFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFErr(null);
    const parsed = farmerPartySchema.safeParse({
      name: fName,
      fatherName: fFatherName,
      cnic: fCnic,
      phone: fPhone,
      village: fVillage,
      tehsil: fTehsil,
      openingBalance: 0,
      status: fStatus,
      notes: fNotes,
    });
    if (!parsed.success) {
      setFErr(parsed.error.issues[0]?.message || 'Invalid farmer details');
      return;
    }
    try {
      const created = await aaratService.saveFarmer({
        name: parsed.data.name,
        ...(parsed.data.fatherName ? { fatherName: parsed.data.fatherName } : {}),
        ...(parsed.data.cnic ? { cnic: parsed.data.cnic } : {}),
        phone: parsed.data.phone,
        village: parsed.data.village,
        ...(parsed.data.tehsil ? { tehsil: parsed.data.tehsil } : {}),
        openingBalance: 0,
        status: parsed.data.status,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ['farmers'] });
      setFarmerCode(created.code);
      setFarmerModalOpen(false);
      setFName('');
      setFFatherName('');
      setFCnic('');
      setFPhone('');
      setFVillage('');
      setFTehsil('Okara');
      setFStatus('Active');
      setFNotes('');
      showToast(`Farmer "${created.name}" added and selected`, 'success');
    } catch (err) {
      setFErr(err instanceof Error ? err.message : 'Unable to save farmer');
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
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
              {editId ? `Edit Aarat Purchase — ${editId}` : 'Add New Aarat Purchase'}
            </h1>
            {existing && (
              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-95 text-light-on-tertiary-container font-label text-label-md">
                {existing.status} · {existing.id}
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Record commodity weights, unit rate, itemized deductions, and farmer payment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/aarat/purchases"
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
            disabled={weightInvalid}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>Save &amp; Post Purchase</span>
          </button>
        </div>
      </section>

      {/* 1. Farmer & Commodity Information */}
      <section
        aria-label="Farmer and Commodity Information"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <header className="border-b border-light-outline pb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Farmer &amp; Commodity Information
          </h2>
          <button
            type="button"
            onClick={() => setFarmerModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              person_add
            </span>
            <span>Add New Farmer</span>
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="farmer-select"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Farmer <span className="text-error-30">*</span>
            </label>
            <select
              id="farmer-select"
              value={farmerCode}
              onChange={(e) => setFarmerCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {farmers
                .filter((f) => f.status === 'Active' || f.code === farmerCode)
                .map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.name} — {f.village}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="arp-date"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Purchase Date <span className="text-error-30">*</span>
            </label>
            <input
              id="arp-date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div>
            <label
              htmlFor="arp-number"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Purchase Number
            </label>
            <input
              id="arp-number"
              type="text"
              readOnly
              value={editId || 'ARP-0043'}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-label text-label-lg tabular-nums cursor-default"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="commodity-select"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Commodity <span className="text-error-30">*</span>
            </label>
            <select
              id="commodity-select"
              value={commodityCode}
              onChange={(e) => setCommodityCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {commodities
                .filter((c) => c.status === 'Active' || c.code === commodityCode)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.variety})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="vehicle-ref"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Vehicle / Bilti No. (Optional)
            </label>
            <input
              id="vehicle-ref"
              type="text"
              value={vehicleRef}
              onChange={(e) => setVehicleRef(e.target.value)}
              placeholder="e.g. Trolley OKR-4412"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div>
            <label
              htmlFor="arp-lot"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Lot / Mandi Slip (Optional)
            </label>
            <input
              id="arp-lot"
              type="text"
              value={lotRef}
              onChange={(e) => setLotRef(e.target.value)}
              placeholder="e.g. Slip #204"
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
        </div>

        {/* Selected Farmer Info Strip */}
        {selectedFarmer && (
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Selected Farmer
              </span>
              <span className="font-label text-label-lg text-light-on-surface">
                {selectedFarmer.name}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Phone &amp; Village
              </span>
              <span className="font-body text-body-md text-light-on-surface tabular-nums">
                {selectedFarmer.phone} · {selectedFarmer.village}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 sm:text-right">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Current Farmer Payable
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(selectedFarmer.currentPayable)}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* 2. Weight, Unit Conversion & Rate Calculation */}
      <section
        aria-label="Weight and Rate Calculation"
        className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
      >
        <header className="border-b border-light-outline pb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Weight, Unit Conversion &amp; Rate
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Net Weight = Gross Weight − Tare Weight. Commodity stock increases by the normalized net
              quantity.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary-95 text-light-on-primary-container font-label text-label-md">
            Manual Weighbridge Entry
          </span>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="weight-unit"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Weight Unit <span className="text-error-30">*</span>
            </label>
            <select
              id="weight-unit"
              value={weightUnit}
              onChange={(e) => setWeightUnit(e.target.value as 'Mann' | 'KG' | 'Ton')}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="Mann">Mann</option>
              <option value="KG">Kilogram (KG)</option>
              <option value="Ton">Metric Ton (1,000 KG)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="mann-kg-factor"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              KG per Mann (Configurable)
            </label>
            <input
              id="mann-kg-factor"
              type="number"
              min={1}
              step={0.5}
              value={kgPerMann}
              onChange={(e) => setKgPerMann(Math.max(1, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div>
            <label
              htmlFor="rate-basis"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Rate Basis <span className="text-error-30">*</span>
            </label>
            <select
              id="rate-basis"
              value={rateBasis}
              onChange={(e) => setRateBasis(e.target.value as 'Mann' | 'KG' | '100KG')}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="Mann">Per Mann</option>
              <option value="KG">Per KG</option>
              <option value="100KG">Per 100 KG (Quintal)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="agreed-rate"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Agreed Rate (PKR) <span className="text-error-30">*</span>
            </label>
            <input
              id="agreed-rate"
              type="number"
              min={0}
              step={1}
              value={agreedRate}
              onChange={(e) => setAgreedRate(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="gross-weight"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Gross Weight <span className="text-error-30">*</span>
            </label>
            <input
              id="gross-weight"
              type="number"
              min={0}
              step={0.01}
              value={grossWeightInput}
              onChange={(e) => setGrossWeightInput(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-headline text-headline-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div>
            <label
              htmlFor="tare-weight"
              className="block font-label text-label-lg text-light-on-surface mb-1.5"
            >
              Tare Weight (Bags / Trolley)
            </label>
            <input
              id="tare-weight"
              type="number"
              min={0}
              step={0.01}
              value={tareWeightInput}
              onChange={(e) => setTareWeightInput(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-headline text-headline-sm tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
            />
          </div>

          <div className="p-3.5 rounded bg-secondary-95/60 border border-agriculture-green/30 flex flex-col justify-center">
            <span className="font-label text-label-sm text-light-on-secondary-container">
              Net Weight (Stock In)
            </span>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-metric text-metric-md text-light-on-secondary-container tabular-nums">
                {formatNumber(netMann, 2)} Mann
              </span>
              <span className="font-label text-label-md text-light-on-secondary-container tabular-nums">
                {formatNumber(netWeightKg)} KG
              </span>
            </div>
          </div>
        </div>

        {weightInvalid && (
          <div className="px-4 py-2.5 rounded bg-error-95 border border-error/30 text-error-30 font-body text-body-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>Tare weight cannot be greater than or equal to gross weight.</span>
          </div>
        )}

        <div className="p-4 rounded bg-light-surface-variant border border-light-outline flex flex-wrap items-center justify-between gap-3">
          <span className="font-body text-body-md text-light-on-surface-variant">
            Calculation: {formatNumber(netWeightInput, 2)} {weightUnit} × {formatPKR(agreedRate)} /{' '}
            {rateBasis}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Gross Amount:
            </span>
            <span className="font-metric text-metric-md text-light-on-surface tabular-nums">
              {formatPKR(grossAmount)}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Itemized Deductions */}
      <section
        aria-label="Itemized Deductions"
        className="bg-light-surface border border-light-outline rounded-md overflow-hidden"
      >
        <header className="px-6 py-4 border-b border-light-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Itemized Deductions
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Add commission (Arhat), loading/palledari, transport, or quality deductions applied to
              this purchase.
            </p>
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {deductions.length} deductions added
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-variant border-b border-light-outline">
              <tr>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant min-w-[210px]">
                  Deduction Type
                </th>
                <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant min-w-[240px]">
                  Description / Basis
                </th>
                <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant w-44">
                  Amount (PKR)
                </th>
                <th className="px-4 py-3 text-right font-label text-label-md text-light-on-surface-variant w-20">
                  Remove
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline">
              {deductions.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3">
                    <select
                      value={d.type}
                      onChange={(e) =>
                        setDeductions((prev) =>
                          prev.map((x) => (x.id === d.id ? { ...x, type: e.target.value } : x)),
                        )
                      }
                      className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                    >
                      <option value="Commission (Arhat)">Commission (Arhat)</option>
                      <option value="Loading / Palledari">Loading / Palledari</option>
                      <option value="Transport / Freight">Transport / Freight</option>
                      <option value="Moisture / Quality">Moisture / Quality</option>
                      <option value="Bardana / Bagging">Bardana / Bagging</option>
                      <option value="Other">Other</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="text"
                      value={d.description}
                      onChange={(e) =>
                        setDeductions((prev) =>
                          prev.map((x) =>
                            x.id === d.id ? { ...x, description: e.target.value } : x,
                          ),
                        )
                      }
                      className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-sm"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      value={d.amount}
                      onChange={(e) =>
                        setDeductions((prev) =>
                          prev.map((x) =>
                            x.id === d.id
                              ? { ...x, amount: Math.max(0, Number(e.target.value)) }
                              : x,
                          ),
                        )
                      }
                      className="w-full px-3 py-2 rounded bg-light-surface-variant border border-light-outline text-right text-light-on-surface font-body text-body-sm tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      aria-label="Remove deduction"
                      onClick={() => setDeductions((prev) => prev.filter((x) => x.id !== d.id))}
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-error-95 hover:text-error-30 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="px-6 py-4 border-t border-light-outline bg-light-surface-variant flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() =>
              setDeductions((prev) => [
                ...prev,
                { id: `d-${Date.now()}`, type: 'Other', description: '', amount: 0 },
              ])
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-lg cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>Add Deduction</span>
          </button>
          <div className="flex items-baseline gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Deductions:
            </span>
            <span className="font-headline text-headline-sm text-error-30 tabular-nums">
              {formatPKR(totalDeductions)}
            </span>
          </div>
        </footer>
      </section>

      {/* 4. Payment Information & Net Payable Summary */}
      <section
        aria-label="Payment Information and Summary"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
      >
        <article className="lg:col-span-2 bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5">
          <header className="border-b border-light-outline pb-3.5 flex items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Farmer Payment Information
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
                  htmlFor="paid-now"
                  className="block font-label text-label-lg text-light-on-surface"
                >
                  Paid Now (PKR)
                </label>
                <button
                  type="button"
                  onClick={() => setPaidNow(netPayable)}
                  className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  Full Net Payable
                </button>
              </div>
              <input
                id="paid-now"
                type="number"
                min={0}
                max={netPayable}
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
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Easypaisa">Easypaisa</option>
                <option value="JazzCash">JazzCash</option>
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
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="pay-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Notes (Optional)
              </label>
              <input
                id="pay-notes"
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Optional farmer settlement note..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>

          <div className="p-4 rounded bg-light-surface-variant border border-light-outline grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Net Payable
              </span>
              <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(netPayable)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Paid Immediately
              </span>
              <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
                {formatPKR(effectivePaid)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Farmer Balance Remaining
              </span>
              <span className="font-headline text-headline-sm text-tertiary-40 tabular-nums">
                {formatPKR(remaining)}
              </span>
            </div>
          </div>
        </article>

        {/* Summary Card */}
        <aside
          aria-label="Aarat Purchase Summary"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-4"
        >
          <header className="border-b border-light-outline pb-3.5">
            <h2 className="font-headline text-headline-md text-light-on-surface">Payable Summary</h2>
          </header>

          <dl className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-md text-light-on-surface-variant">Net Weight</dt>
              <dd className="font-label text-label-lg text-light-on-surface tabular-nums">
                {formatNumber(netMann, 2)} Mann
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-md text-light-on-surface-variant">Gross Amount</dt>
              <dd className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                {formatPKR(grossAmount)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-body text-body-md text-light-on-surface-variant">
                Less: Deductions
              </dt>
              <dd className="font-headline text-headline-sm text-error-30 tabular-nums">
                − {formatPKR(totalDeductions)}
              </dd>
            </div>
            <div className="pt-3 border-t border-light-outline flex flex-col gap-1">
              <dt className="font-label text-label-md text-light-on-surface-variant">
                Net Payable to Farmer
              </dt>
              <dd className="font-metric text-metric-lg text-light-primary tabular-nums">
                {formatPKR(netPayable)}
              </dd>
            </div>
            <div className="p-3 rounded bg-secondary-95/50 border border-agriculture-green/30 text-body-sm text-light-on-secondary-container">
              Stock Impact: <strong>+{formatNumber(netWeightKg)} KG</strong> added to commodity pool
            </div>
          </dl>
        </aside>
      </section>

      {/* Bottom Action Bar */}
      <footer className="bg-light-surface border border-light-outline rounded-md p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-light-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
            info
          </span>
          <span className="font-body text-body-sm">
            Posting commits net commodity stock, weight details, deductions, and farmer Khata
            atomically.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/aarat/purchases"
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
            disabled={weightInvalid}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>Save &amp; Post Purchase</span>
          </button>
        </div>
      </footer>

      {/* Inline Add New Farmer Modal */}
      <Modal
        open={farmerModalOpen}
        onClose={() => setFarmerModalOpen(false)}
        title="Add New Farmer"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddFarmer} className="flex flex-col gap-4" noValidate>
          {fErr && <div className="px-3 py-2 rounded bg-error-95 text-error-30 text-sm">{fErr}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-frm-name"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Farmer Name <span className="text-error-30">*</span>
              </label>
              <input
                id="new-frm-name"
                type="text"
                required
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="e.g. Ch. Muhammad Tariq"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="new-frm-father"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Father / Guardian Name
              </label>
              <input
                id="new-frm-father"
                type="text"
                value={fFatherName}
                onChange={(e) => setFFatherName(e.target.value)}
                placeholder="e.g. Haji Karam Din"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-frm-phone"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Phone Number <span className="text-error-30">*</span>
              </label>
              <input
                id="new-frm-phone"
                type="tel"
                required
                value={fPhone}
                onChange={(e) => setFPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="new-frm-cnic"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                CNIC (Optional)
              </label>
              <input
                id="new-frm-cnic"
                type="text"
                value={fCnic}
                onChange={(e) => setFCnic(e.target.value)}
                placeholder="35302-1234567-1"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-frm-village"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Village / Chak <span className="text-error-30">*</span>
              </label>
              <input
                id="new-frm-village"
                type="text"
                required
                value={fVillage}
                onChange={(e) => setFVillage(e.target.value)}
                placeholder="e.g. Chak 22/GD"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
            <div>
              <label
                htmlFor="new-frm-tehsil"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Tehsil / District
              </label>
              <input
                id="new-frm-tehsil"
                type="text"
                value={fTehsil}
                onChange={(e) => setFTehsil(e.target.value)}
                placeholder="e.g. Okara"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-frm-status"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Status
              </label>
              <select
                id="new-frm-status"
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="new-frm-notes"
                className="block font-label text-label-lg text-light-on-surface mb-1.5"
              >
                Notes (Optional)
              </label>
              <input
                id="new-frm-notes"
                type="text"
                value={fNotes}
                onChange={(e) => setFNotes(e.target.value)}
                placeholder="Primary crops..."
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md"
              />
            </div>
          </div>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setFarmerModalOpen(false)}
              className="px-4 py-2 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Save Farmer
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Post Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm & Post Aarat Purchase"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Posting will credit Commodity Stock by Net Weight and record the Net Payable in the
            Farmer Khata.
          </p>
          <div className="p-3.5 rounded bg-light-surface-variant border border-light-outline flex flex-col gap-2 text-body-sm">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Farmer:</span>
              <strong>{selectedFarmer?.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Commodity &amp; Net Wt:</span>
              <strong>
                {selectedCommodity?.name} • {formatNumber(netMann, 2)} Mann
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Gross / Deductions:</span>
              <span>
                {formatPKR(grossAmount)} − {formatPKR(totalDeductions)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-light-outline">
              <span className="font-label text-light-on-surface">Net Payable:</span>
              <strong className="text-light-primary">{formatPKR(netPayable)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Paid Now / Remaining:</span>
              <span>
                {formatPKR(effectivePaid)} / {formatPKR(remaining)}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5">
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
