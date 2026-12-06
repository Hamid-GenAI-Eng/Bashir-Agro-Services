import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { stockService } from '@/services/stockService';
import { productSchema } from '@/lib/validators';
import { Product } from '@/types/domain';
import { useToast } from '@/contexts/ToastContext';

export const ProductFormPage: React.FC = () => {
  const { code: editCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const isEdit = Boolean(editCode);

  const { data: existing } = useQuery({
    queryKey: ['product', editCode],
    queryFn: () => (editCode ? stockService.getProductByCode(editCode) : Promise.resolve(undefined)),
    enabled: Boolean(editCode),
  });

  const [code, setCode] = useState('AUTO');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Product['category']>('Seeds');
  const [brand, setBrand] = useState('');
  const [packing, setPacking] = useState('50 KG');
  const [unit, setUnit] = useState('Bag');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [salePrice, setSalePrice] = useState('0');
  const [minStock, setMinStock] = useState('10');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setCode(existing.code);
      setName(existing.name);
      setCategory(existing.category);
      setBrand(existing.brand);
      setPacking(existing.packing);
      setUnit(existing.unit.replace(/s$/, ''));
      setPurchasePrice(String(existing.purchasePrice));
      setSalePrice(String(existing.salePrice));
      setMinStock(String(existing.minStock));
    }
  }, [existing]);

  const pNum = parseFloat(purchasePrice) || 0;
  const sNum = parseFloat(salePrice) || 0;
  const marginDiff = sNum - pNum;
  const marginPct = pNum > 0 ? ((marginDiff / pNum) * 100).toFixed(1) : '0.0';

  const saveProduct = async (andAnother: boolean) => {
    setErrMsg(null);
    const parsed = productSchema.safeParse({
      code: code.trim() || 'AUTO',
      name,
      category,
      brand,
      packing,
      unit,
      purchasePrice,
      salePrice,
      minStock,
    });
    if (!parsed.success) {
      setErrMsg(parsed.error.issues[0]?.message || 'Please check product fields');
      return;
    }
    const unitPlural =
      parsed.data.unit === 'Bag'
        ? 'Bags'
        : parsed.data.unit === 'Bottle'
          ? 'Bottles'
          : parsed.data.unit === 'Pack' || parsed.data.unit === 'Packet'
            ? 'Packets'
            : parsed.data.unit;
    try {
      await stockService.saveProduct({
        code: parsed.data.code,
        name: parsed.data.name,
        category: parsed.data.category,
        brand: parsed.data.brand,
        packing: parsed.data.packing,
        unit: unitPlural,
        availableQty: isEdit && existing ? existing.availableQty : 0,
        minStock: parsed.data.minStock,
        purchasePrice: parsed.data.purchasePrice,
        salePrice: parsed.data.salePrice,
        status: 'Active',
        isEdit,
      });
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save product');
      return;
    }
    await queryClient.invalidateQueries();
    if (andAnother) {
      showToast(`Saved "${parsed.data.name}"! Form cleared for next product.`, 'success');
      setCode('AUTO');
      setName('');
      setBrand('');
    } else {
      showToast(`Product "${parsed.data.name}" added to catalog! Add stock via Store Purchases.`, 'success');
      navigate('/stock');
    }
  };

  return (
    <>
      <header className="flex flex-col gap-3">
        <div>
          <Link
            to="/stock"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span className="font-label text-label-md">Back to Stock Management</span>
          </Link>
        </div>
        <div className="flex flex-col gap-1">
          <h1 id="page-heading" className="font-headline text-headline-lg text-light-on-surface">
            {isEdit ? `Edit Product — ${editCode}` : 'Add New Product'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Add a product to your agriculture store inventory.
          </p>
        </div>
      </header>

      {errMsg && (
        <div className="px-4 py-3 rounded-md bg-error-95 border border-error/30 text-error-30 font-body text-body-sm">
          {errMsg}
        </div>
      )}

      <form
        id="add-product-form"
        onSubmit={(e) => {
          e.preventDefault();
          saveProduct(false);
        }}
        className="flex flex-col gap-6"
        noValidate
      >
        {/* Section A: Basic Information */}
        <section
          aria-label="Basic Information"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Basic Information
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Create each product once so purchases and sales update stock automatically.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="prod-name" className="font-label text-label-lg text-light-on-surface">
                Product Name
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Super Basmati Seed"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-sku" className="font-label text-label-lg text-light-on-surface">
                Product Code / SKU (Leave &apos;AUTO&apos; to generate)
              </label>
              <input
                id="prod-sku"
                type="text"
                required
                readOnly={isEdit}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="AUTO or e.g. AGR-SD-101"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prod-cat" className="font-label text-label-lg text-light-on-surface">
                Category
              </label>
              <select
                id="prod-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as Product['category'])}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              >
                <option value="Seeds">Seeds</option>
                <option value="Pesticides">Pesticides</option>
                <option value="Fertilizers">Fertilizers</option>
                <option value="Micronutrients">Micronutrients</option>
                <option value="Equipment">Equipment</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="prod-brand" className="font-label text-label-lg text-light-on-surface">
                Brand / Company
              </label>
              <input
                id="prod-brand"
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Guard Seeds, Engro, FFC, Bayer"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>
        </section>

        {/* Section B: Packing & Units */}
        <section
          aria-label="Packing and Units"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Packing &amp; Units
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Define consistent packing size and low-stock alert threshold.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pack-size" className="font-label text-label-lg text-light-on-surface">
                Packing Size
              </label>
              <input
                id="pack-size"
                type="text"
                required
                value={packing}
                onChange={(e) => setPacking(e.target.value)}
                placeholder="e.g. 50 KG, 500 ML"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pack-unit" className="font-label text-label-lg text-light-on-surface">
                Unit
              </label>
              <select
                id="pack-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              >
                <option value="Bag">Bag</option>
                <option value="KG">KG</option>
                <option value="Gram">Gram</option>
                <option value="Packet">Packet</option>
                <option value="Bottle">Bottle</option>
                <option value="Liter">Liter</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="min-stock" className="font-label text-label-lg text-light-on-surface">
                Minimum Stock Alert
              </label>
              <input
                id="min-stock"
                type="number"
                min={0}
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>
        </section>

        {/* Section C: Pricing Information */}
        <section
          aria-label="Pricing Information"
          className="bg-light-surface border border-light-outline rounded-md p-6 flex flex-col gap-5"
        >
          <header className="pb-3 border-b border-light-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Pricing Information
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                All prices are recorded in Pakistani Rupees (PKR).
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-95 text-light-on-secondary-container">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              <span className="font-label text-label-md tabular-nums">
                Margin: PKR {marginDiff.toLocaleString('en-US')} ({marginDiff >= 0 ? '+' : ''}
                {marginPct}%)
              </span>
            </div>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="purchase-price"
                className="font-label text-label-lg text-light-on-surface"
              >
                Purchase Price (PKR)
              </label>
              <input
                id="purchase-price"
                type="number"
                min={0}
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="sale-price" className="font-label text-label-lg text-light-on-surface">
                Sale Price (PKR)
              </label>
              <input
                id="sale-price"
                type="number"
                min={0}
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-variant border border-light-outline text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:bg-light-surface"
              />
            </div>
          </div>
        </section>

        {/* Catalog Stock Policy Notice */}
        <section
          aria-label="Stock Policy Notice"
          className="bg-primary-99 border border-light-primary/25 rounded-md p-5 flex items-start gap-3"
        >
          <span className="material-symbols-outlined text-[20px] text-light-primary mt-0.5">
            inventory_2
          </span>
          <div className="flex flex-col gap-1">
            <span className="font-headline text-headline-sm text-light-on-primary-container">
              Stock Quantities Are Added Only via Store Purchases
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {isEdit
                ? `Editing catalog details preserves current stock (${existing?.availableQty ?? 0} ${unit}). Record a Store Purchase to add more inventory.`
                : 'New products are registered in the catalog with 0 stock and immediately appear in the Store Purchases product dropdown.'}
            </p>
          </div>
        </section>

        {/* Form Actions */}
        <footer className="flex flex-wrap items-center justify-end gap-3 pt-2 pb-6">
          <Link
            to="/stock"
            className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant font-label text-label-lg whitespace-nowrap"
          >
            Cancel
          </Link>
          {!isEdit && (
            <button
              type="button"
              onClick={() => saveProduct(true)}
              className="px-4 py-2.5 rounded bg-light-surface border border-light-outline text-light-primary hover:bg-primary-99 font-label text-label-lg whitespace-nowrap cursor-pointer"
            >
              Save &amp; Add Another
            </button>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-primary-teal/90 font-label text-label-lg whitespace-nowrap cursor-pointer"
          >
            Save Product
          </button>
        </footer>
      </form>
    </>
  );
};
