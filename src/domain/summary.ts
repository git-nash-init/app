import { inRange, monthRangeOf, type DateRange } from './dates';
import { computeTripDeductions } from './deduction';
import { effectiveSchedule, taxYearOf, taxYearRange } from './regions';
import { RECEIPT_CATEGORIES, type IsoDate, type Receipt, type ReceiptCategory, type Settings, type Trip } from './types';

export interface PeriodSummary {
  range: DateRange;
  tripCount: number;
  businessTripCount: number;
  businessDistanceM: number;
  personalDistanceM: number;
  mileageDeductionMinor: number;
  receiptCount: number;
  receiptsTotalMinor: number;
  receiptsByCategory: Record<ReceiptCategory, number>;
  /** Receipts in the period logged in a different currency; left out of every total. */
  otherCurrencyReceiptCount: number;
  /** Mileage deduction plus receipts, excluding fuel (see `estimateSavings`). */
  deductibleTotalMinor: number;
  estimatedSavingsMinor: number;
}

/**
 * Fuel is excluded from the deductible total: flat mileage rates (IRS standard rate,
 * HMRC simplified expenses, CRA per-km allowance) already cover fuel, so counting the
 * receipts as well would overstate the saving.
 */
export function deductibleReceiptsMinor(byCategory: Record<ReceiptCategory, number>): number {
  return RECEIPT_CATEGORIES.reduce((sum, category) => (category === 'fuel' ? sum : sum + byCategory[category]), 0);
}

export function estimateSavings(deductibleMinor: number, taxRatePct: number): number {
  const rate = Math.min(100, Math.max(0, taxRatePct)) / 100;
  return Math.round(deductibleMinor * rate);
}

export function summarise(
  trips: readonly Trip[],
  receipts: readonly Receipt[],
  settings: Settings,
  range: DateRange,
  /** Pass a precomputed map when summarising several ranges over the same trips. */
  deductions: Map<number, number> = computeTripDeductions(trips, effectiveSchedule(settings))
): PeriodSummary {
  const summary: PeriodSummary = {
    range,
    tripCount: 0,
    businessTripCount: 0,
    businessDistanceM: 0,
    personalDistanceM: 0,
    mileageDeductionMinor: 0,
    receiptCount: 0,
    receiptsTotalMinor: 0,
    receiptsByCategory: { fuel: 0, meals: 0, tools: 0, supplies: 0, software: 0, other: 0 },
    otherCurrencyReceiptCount: 0,
    deductibleTotalMinor: 0,
    estimatedSavingsMinor: 0,
  };

  for (const trip of trips) {
    if (!inRange(trip.date, range)) continue;
    summary.tripCount += 1;
    if (trip.purpose === 'business') {
      summary.businessTripCount += 1;
      summary.businessDistanceM += trip.distanceM;
      summary.mileageDeductionMinor += deductions.get(trip.id) ?? 0;
    } else {
      summary.personalDistanceM += trip.distanceM;
    }
  }

  for (const receipt of receipts) {
    if (!inRange(receipt.date, range)) continue;
    if (receipt.currency !== settings.currency) {
      summary.otherCurrencyReceiptCount += 1;
      continue;
    }
    summary.receiptCount += 1;
    summary.receiptsTotalMinor += receipt.amountMinor;
    summary.receiptsByCategory[receipt.category] += receipt.amountMinor;
  }

  summary.deductibleTotalMinor =
    summary.mileageDeductionMinor + deductibleReceiptsMinor(summary.receiptsByCategory);
  summary.estimatedSavingsMinor = estimateSavings(summary.deductibleTotalMinor, settings.taxRatePct);
  return summary;
}

export type PeriodKind = 'month' | 'year';

/** The calendar month, or the regional tax year, containing `date`. */
export function rangeFor(kind: PeriodKind, date: IsoDate, settings: Settings): DateRange {
  if (kind === 'month') return monthRangeOf(date);
  const start = effectiveSchedule(settings).taxYearStart;
  return taxYearRange(taxYearOf(date, start), start);
}

export const CATEGORY_LABEL: Record<ReceiptCategory, string> = {
  fuel: 'Fuel',
  meals: 'Meals',
  tools: 'Tools',
  supplies: 'Supplies',
  software: 'Software',
  other: 'Other',
};

/** "1 receipt in another currency is" / "3 receipts in another currency are", to start a sentence. */
export function otherCurrencyReceipts(count: number): string {
  return count === 1 ? '1 receipt in another currency is' : `${count} receipts in another currency are`;
}
