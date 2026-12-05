import { z } from 'zod';

export const paymentMethodSchema = z.enum([
  'Cash',
  'Bank Transfer',
  'Cheque',
  'EasyPaisa / JazzCash',
  'JazzCash / EasyPaisa',
  'Easypaisa',
  'JazzCash',
  'Other',
]);

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const entityStatusSchema = z.enum(['Active', 'Inactive']);
export type EntityStatus = z.infer<typeof entityStatusSchema>;

export const settlementStatusSchema = z.enum([
  'Draft',
  'Posted',
  'Paid',
  'Partial',
  'Unpaid',
  'Reversed',
]);
export type SettlementStatus = z.infer<typeof settlementStatusSchema>;

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function formatDisplayDate(input: Date | string): string {
  const iso = typeof input === 'string' ? input.slice(0, 10) : toIsoDate(input);
  const parts = iso.split('-');
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2] ?? '01';
  const monthLabel = MONTHS[monthIdx] ?? 'Jan';
  return `${day} ${monthLabel} ${String(year)}`;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function deriveInitials(name: string): string {
  const tokens = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = tokens[0];
  if (!first) {
    return 'BA';
  }
  const second = tokens[1];
  if (!second) {
    return first.slice(0, 2).toUpperCase();
  }
  return `${first.slice(0, 1)}${second.slice(0, 1)}`.toUpperCase();
}
