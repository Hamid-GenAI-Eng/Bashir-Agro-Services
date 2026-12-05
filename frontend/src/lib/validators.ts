import { z } from 'zod';

export const loginSchema = z.object({
  identity: z.string().trim().min(2, 'Enter your phone number or username'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  rememberMe: z.boolean().default(true),
});

export const partySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  phone: z
    .string()
    .trim()
    .min(7, 'Valid phone number is required')
    .max(20),
  villageOrAddress: z.string().trim().max(200).optional().default(''),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').max(999999999),
  notes: z.string().trim().max(500).optional().default(''),
});

export const paymentSchema = (maxAllowed?: number) =>
  z.object({
    amount: z.coerce
      .number()
      .positive('Payment amount must be greater than zero')
      .refine((v) => maxAllowed === undefined || v <= maxAllowed, {
        message:
          maxAllowed !== undefined
            ? `Amount cannot exceed remaining balance (PKR ${maxAllowed.toLocaleString('en-US')})`
            : 'Invalid amount',
      }),
    date: z.string().min(1, 'Payment date is required'),
    method: z.enum([
      'Cash',
      'Bank Transfer',
      'Cheque',
      'EasyPaisa / JazzCash',
      'Easypaisa',
      'JazzCash',
      'Other',
    ]),
    reference: z.string().trim().max(80).optional().default(''),
    notes: z.string().trim().max(300).optional().default(''),
  });

export const stockAdjustmentSchema = z.object({
  type: z.enum(['Add Stock (+)', 'Reduce Stock (−)', 'Set Exact Quantity']),
  quantity: z.coerce.number().min(0, 'Quantity must be zero or positive'),
  reason: z.string().trim().min(2, 'Reason is required').max(160),
  notes: z.string().trim().max(300).optional().default(''),
});

export const productSchema = z.object({
  code: z.string().trim().min(2, 'SKU / Code is required').max(40),
  name: z.string().trim().min(2, 'Product name is required').max(120),
  category: z.enum(['Seeds', 'Fertilizers', 'Pesticides', 'Micronutrients', 'Equipment']),
  brand: z.string().trim().min(1, 'Brand is required').max(80),
  packing: z.string().trim().min(1, 'Packing size is required').max(60),
  unit: z.enum(['Bag', 'Bottle', 'Pack', 'Packet', 'Litre', 'Liter', 'Kg', 'KG', 'Gram', 'Unit']),
  purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative'),
  salePrice: z.coerce.number().min(0, 'Sale price cannot be negative'),
  minStock: z.coerce.number().min(0, 'Minimum alert threshold cannot be negative'),
  openingQty: z.coerce.number().min(0, 'Opening quantity cannot be negative'),
});

export const commoditySchema = z.object({
  code: z.string().trim().min(2, 'Commodity code is required').max(40),
  name: z.string().trim().min(2, 'Commodity name is required').max(120),
  category: z.enum(['Rice / Paddy', 'Wheat', 'Maize / Corn', 'Cotton', 'Pulses / Beans', 'Oilseeds']),
  baseUnit: z.enum(['kg', 'maund']).default('kg'),
  conversionNote: z.string().trim().max(120).optional().default('1 Maund = 40 kg'),
  avgPurchaseRatePerKg: z.coerce.number().min(0),
  refSaleRatePerKg: z.coerce.number().min(0),
  minAlertKg: z.coerce.number().min(0),
  openingKg: z.coerce.number().min(0),
});
