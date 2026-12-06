import { z } from 'zod';

export const loginSchema = z.object({
  identity: z.string().trim().min(2, 'Enter your phone number or username'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  rememberMe: z.boolean().default(true),
});

export const partySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(140),
  phone: z
    .string()
    .trim()
    .min(7, 'Valid phone number is required')
    .max(30),
  villageOrAddress: z.string().trim().max(240).optional().default(''),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').max(999999999),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const supplierPartySchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(140),
  contactPerson: z.string().trim().max(120).optional().default(''),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  address: z.string().trim().min(2, 'City / Address is required').max(240),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').max(999999999).default(0),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const customerPartySchema = z.object({
  name: z.string().trim().min(2, 'Customer name is required').max(140),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  address: z.string().trim().min(2, 'City / Mandi address is required').max(240),
  openingBalance: z.coerce.number().min(0, 'Opening Store balance cannot be negative').max(999999999).default(0),
  openingAaratBalance: z.coerce.number().min(0, 'Opening Aarat balance cannot be negative').max(999999999).default(0),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const farmerPartySchema = z.object({
  name: z.string().trim().min(2, 'Farmer name is required').max(140),
  fatherName: z.string().trim().max(140).optional().default(''),
  cnic: z.string().trim().max(24).optional().default(''),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  village: z.string().trim().min(2, 'Village / Chak is required').max(180),
  tehsil: z.string().trim().max(120).optional().default(''),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').max(999999999).default(0),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  notes: z.string().trim().max(1000).optional().default(''),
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
  type: z.enum(['Reduce Stock (−)']),
  quantity: z.coerce.number().positive('Reduction quantity must be greater than zero'),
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
