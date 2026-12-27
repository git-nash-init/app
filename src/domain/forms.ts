import { formatDate, monthName, monthRange, type DateRange } from './dates';
import { taxYearLabel, taxYearOf, taxYearRange } from './regions';
import type { PeriodKind } from './summary';
import type { DistanceUnit, IsoDate, OdometerReading } from './types';
import { formatDistance, metresToUnit, parseDecimal, toMinor, unitLabel, unitToMetres } from './units';

/** Input checks shared by the step-by-step flows and the single-page edit forms. */

export const MAX_TRIP_DISTANCE = 5000;
export const MAX_RECEIPT_TOTAL = 1_000_000;

/** Distance as the user would type it: up to two decimals, no trailing zeros, empty for zero. */
export function distanceText(metres: number, unit: DistanceUnit): string {
  return metres > 0 ? String(Number(metresToUnit(metres, unit).toFixed(2))) : '';
}

export function checkDistance(text: string, unit: DistanceUnit): { metres: number; error: string | null } {
  const parsed = parseDecimal(text);
  if (parsed === null || parsed <= 0) return { metres: 0, error: `Enter the distance in ${unitLabel(unit, 'long')}` };
  if (parsed > MAX_TRIP_DISTANCE) return { metres: 0, error: 'That is further than a single trip can be. Check the number.' };
  return { metres: unitToMetres(parsed, unit), error: null };
}

export function amountText(minor: number | null | undefined): string {
  return minor && minor > 0 ? (minor / 100).toFixed(2) : '';
}

export function checkAmount(text: string, missing = 'Enter the receipt total', most = MAX_RECEIPT_TOTAL): { minor: number; error: string | null } {
  const parsed = parseDecimal(text);
  if (parsed === null || parsed <= 0) return { minor: 0, error: missing };
  if (parsed > most) return { minor: 0, error: 'That amount looks too large. Check the number.' };
  return { minor: toMinor(parsed), error: null };
}

export function checkMerchant(text: string): string | null {
  return text.trim() ? null : 'Enter who you paid';
}

/** A percentage from 0 to 100, or null when the text is not one. */
export function parsePercent(text: string): number | null {
  const value = parseDecimal(text);
  return value === null || value > 100 ? null : value;
}

export interface ReportPeriod {
  range: DateRange;
  /** "March 2026" or "Tax year 2026". */
  label: string;
  /** Report title: "March 2026 tax report". */
  title: string;
  isLatest: boolean;
}

/** The month or tax year `offset` periods before the one containing `today`. */
export function reportPeriod(
  kind: PeriodKind,
  offset: number,
  today: IsoDate,
  taxYearStart: { month: number; day: number }
): ReportPeriod {
  const back = Math.max(0, Math.floor(offset));
  if (kind === 'month') {
    const [year, month] = today.split('-').map(Number);
    const index = year * 12 + (month - 1) - back;
    const y = Math.floor(index / 12);
    const m = (index % 12) + 1;
    const label = `${monthName(m)} ${y}`;
    return { range: monthRange(y, m), label, title: `${label} tax report`, isLatest: back === 0 };
  }
  const taxYear = taxYearOf(today, taxYearStart) - back;
  const label = `Tax year ${taxYearLabel(taxYear, taxYearStart)}`;
  return { range: taxYearRange(taxYear, taxYearStart), label, title: `${label} report`, isLatest: back === 0 };
}

/** A rate or percentage as text, without float noise ("0.7250000001") or forced trailing zeros. */
export function numberText(value: number): string {
  return String(Number(value.toFixed(4)));
}

/** A custom mileage rate: zero or more, at most 100 per unit. */
export function parseRate(text: string): number | null {
  const value = parseDecimal(text);
  return value === null || value > 100 ? null : value;
}

const MAX_ODOMETER = 2_000_000;

/** An odometer only goes up, so a reading has to fit between the ones before and after it. */
export function checkReading(
  text: string,
  date: IsoDate,
  unit: DistanceUnit,
  others: readonly Pick<OdometerReading, 'date' | 'readingM'>[]
): { metres: number; error: string | null } {
  const parsed = parseDecimal(text);
  if (parsed === null || parsed > MAX_ODOMETER) return { metres: 0, error: `Enter the number on the odometer, in ${unitLabel(unit, 'long')}` };
  const metres = unitToMetres(parsed, unit);
  if (others.some((other) => other.date === date)) return { metres: 0, error: 'There is already a reading for this day. Delete it first, or pick another day.' };
  const wrong = others.find((other) => (other.date < date && other.readingM > metres) || (other.date > date && other.readingM < metres));
  if (wrong) {
    return { metres: 0, error: `It was ${formatDistance(wrong.readingM, unit)} on ${formatDate(wrong.date)}. Check the number and the date.` };
  }
  return { metres, error: null };
}
