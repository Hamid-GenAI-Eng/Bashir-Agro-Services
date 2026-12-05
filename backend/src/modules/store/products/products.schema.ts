import { z } from 'zod';
import { entityStatusSchema } from '../../../shared/types/common.js';

export const productCategorySchema = z.enum([
  'Seeds',
  'Fertilizers',
  'Pesticides',
  'Micronutrients',
  'Equipment',
]);

export const productCodeParamSchema = z.object({
  code: z.string().trim().min(1).max(40),
});

export const createProductSchema = z.object({
  code: z.string().trim().min(2).max(32).optional(),
  name: z.string().trim().min(2, 'Product name is required.').max(140),
  category: productCategorySchema,
  brand: z.string().trim().min(1, 'Brand is required.').max(100),
  packing: z.string().trim().min(1, 'Packing is required.').max(60),
  unit: z.string().trim().min(1, 'Unit is required.').max(24),
  availableQty: z.coerce.number().min(0).max(999_999_999).default(0),
  minStock: z.coerce.number().min(0).max(999_999_999).default(0),
  purchasePrice: z.coerce.number().min(0).max(999_999_999),
  salePrice: z.coerce.number().min(0).max(999_999_999),
  status: entityStatusSchema.default('Active'),
});

export const updateProductSchema = z.object({
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(140),
  category: productCategorySchema,
  brand: z.string().trim().min(1).max(100),
  packing: z.string().trim().min(1).max(60),
  unit: z.string().trim().min(1).max(24),
  minStock: z.coerce.number().min(0).max(999_999_999),
  purchasePrice: z.coerce.number().min(0).max(999_999_999),
  salePrice: z.coerce.number().min(0).max(999_999_999),
  status: entityStatusSchema.default('Active'),
  isEdit: z.boolean().optional(),
});

export const adjustStockSchema = z.object({
  mode: z.enum([
    'Add Stock (+)',
    'Reduce Stock (−)',
    'Reduce Stock (-)',
    'Set Exact Quantity',
  ]),
  qty: z.coerce.number().min(0, 'Adjustment quantity cannot be negative.').max(999_999_999),
  reason: z.string().trim().min(2, 'Adjustment reason is required.').max(240),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
