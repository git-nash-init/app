import type { CurrencyCode, DistanceUnit } from './types';

export const METRES_PER_MILE = 1609.344;
export const METRES_PER_KM = 1000;

export function metresPerUnit(unit: DistanceUnit): number {
  return unit === 'mi' ? METRES_PER_MILE : METRES_PER_KM;
}

export function metresToUnit(metres: number, unit: DistanceUnit): number {
  return metres / metresPerUnit(unit);
}

export function unitToMetres(value: number, unit: DistanceUnit): number {
  return Math.round(value * metresPerUnit(unit));
}

export function unitLabel(unit: DistanceUnit, style: 'short' | 'long' = 'short'): string {
  if (style === 'short') return unit;
  return unit === 'mi' ? 'miles' : 'kilometres';
}

/** "12.4 mi" — one decimal below 100, whole numbers above, grouped thousands. */
export function formatDistance(metres: number, unit: DistanceUnit, withUnit = true): string {
  const value = metresToUnit(metres, unit);
  const decimals = Math.abs(value) < 100 ? 1 : 0;
  const text = groupThousands(value.toFixed(decimals));
  return withUnit ? `${text} ${unit}` : text;
}

const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  USD: '$',
  GBP: '£',
  CAD: 'CA$',
  EUR: '€',
  INR: '₹',
  AUD: 'A$',
};

export function currencySymbol(currency: CurrencyCode): string {
  return CURRENCY_SYMBOL[currency];
}

/** Indian grouping: the last three digits, then pairs. 12500000 becomes 1,25,00,000. */
function groupLakhs(fixed: string): string {
  const [whole, fraction] = fixed.split('.');
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = head ? `${head},${whole.slice(-3)}` : whole;
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

function groupThousands(fixed: string): string {
  const [whole, fraction] = fixed.split('.');
  const sign = whole.startsWith('-') ? '-' : '';
  const digits = sign ? whole.slice(1) : whole;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? `${sign}${grouped}` : `${sign}${grouped}.${fraction}`;
}

/**
 * Formats minor units as money. Hand-rolled instead of Intl because Hermes' Intl
 * currency output differs between Android versions and reports must be stable.
 */
export function formatMoney(minor: number, currency: CurrencyCode, opts: { symbol?: boolean; /** No pence from 1,000 up, for tight spaces. */ short?: boolean } = {}): string {
  const negative = minor < 0;
  const fixed = (Math.abs(minor) / 100).toFixed(opts.short && Math.abs(minor) >= 100_000 ? 0 : 2);
  const body = currency === 'INR' ? groupLakhs(fixed) : groupThousands(fixed);
  const prefix = opts.symbol === false ? '' : CURRENCY_SYMBOL[currency];
  return `${negative ? '-' : ''}${prefix}${body}`;
}

/** Rates can carry half-cents (IRS 72.5¢), so show up to three decimals without trailing zeros past two. */
export function formatRate(rate: number, currency: CurrencyCode, unit: DistanceUnit): string {
  const fixed = rate.toFixed(3).replace(/0$/, '');
  return `${CURRENCY_SYMBOL[currency]}${fixed}/${unit}`;
}

/** Parses user-typed decimals ("1,234.50", "12,5"). Returns null when not a non-negative number. */
export function parseDecimal(text: string): number | null {
  const cleaned = text.trim().replace(/[^\d.,-]/g, '');
  if (!cleaned || cleaned.includes('-')) return null;
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalised: string;
  if (lastDot === -1 && lastComma === -1) {
    normalised = cleaned;
  } else if (lastDot > lastComma) {
    normalised = cleaned.replace(/,/g, '');
  } else {
    // A comma is the last separator. Three trailing digits means a thousands group ("1,234").
    const tail = cleaned.length - lastComma - 1;
    normalised = tail === 3 && lastDot === -1 ? cleaned.replace(/,/g, '') : cleaned.replace(/\./g, '').replace(',', '.');
  }
  if (!/^\d*\.?\d*$/.test(normalised) || normalised === '' || normalised === '.') return null;
  const value = Number(normalised);
  return Number.isFinite(value) ? value : null;
}

export function toMinor(amount: number): number {
  return Math.round(amount * 100);
}
