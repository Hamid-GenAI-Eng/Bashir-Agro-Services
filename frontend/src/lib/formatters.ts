/**
 * Formatting helpers with integer-safe PKR rounding to prevent floating-point drift.
 */

export function roundPKR(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function formatPKR(value: number): string {
  const rounded = roundPKR(value);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-PKR ${abs}` : `PKR ${abs}`;
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function toKg(qty: number, unit: 'kg' | 'maund'): number {
  if (!Number.isFinite(qty) || qty < 0) return 0;
  return unit === 'maund' ? Math.round(qty * 40 * 100) / 100 : Math.round(qty * 100) / 100;
}

export function kgToMaunds(kg: number): number {
  if (!Number.isFinite(kg)) return 0;
  return Math.round((kg / 40) * 100) / 100;
}

export function sanitizeText(input: string): string {
  return input.replace(/[<>]/g, '').trim();
}
