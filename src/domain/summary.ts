import { inRange, monthRangeOf, type DateRange } from './dates';
import { isVehicleCost } from './actualCosts';
import { REGIONS, taxYearOf, taxYearRange } from './regions';
import { RECEIPT_CATEGORIES, type IsoDate, type LogBook, type ReceiptCategory, type Settings } from './types';
import { worthOf, type Worth } from './worth';

export interface PeriodSummary {
  range: DateRange;
  tripCount: number;
  businessTripCount: number;
  businessDistanceM: number;
  personalDistanceM: number;
  /** From trips at a rate per mile or km, or the work share of fuel and upkeep when actual costs are used. */
  mileageDeductionMinor: number;
  receiptCount: number;
  receiptsTotalMinor: number;
  receiptsByCategory: Record<ReceiptCategory, number>;
  /** Receipts in the period logged in a different currency; left out of every total. */
  otherCurrencyReceiptCount: number;
  /** Fuel and upkeep in the period, before any share is taken. */
  vehicleCostsMinor: number;
  /** Mileage deduction plus every receipt that is not a vehicle cost. */
  deductibleTotalMinor: number;
  estimatedSavingsMinor: number;
}

export function estimateSavings(deductibleMinor: number, taxRatePct: number): number {
  const rate = Math.min(100, Math.max(0, taxRatePct)) / 100;
  return Math.round(deductibleMinor * rate);
}

export function summarise(
  log: LogBook,
  settings: Settings,
  range: DateRange,
  /** Pass a precomputed value when summarising several ranges over the same log. */
  worth: Worth = worthOf(log, settings)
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
    receiptsByCategory: Object.fromEntries(RECEIPT_CATEGORIES.map((category) => [category, 0])) as Record<ReceiptCategory, number>,
    otherCurrencyReceiptCount: 0,
    vehicleCostsMinor: 0,
    deductibleTotalMinor: 0,
    estimatedSavingsMinor: 0,
  };

  for (const trip of log.trips) {
    if (!inRange(trip.date, range)) continue;
    summary.tripCount += 1;
    if (trip.purpose === 'business') {
      summary.businessTripCount += 1;
      summary.businessDistanceM += trip.distanceM;
      summary.mileageDeductionMinor += worth.trips.get(trip.id) ?? 0;
    } else {
      summary.personalDistanceM += trip.distanceM;
    }
  }

  for (const receipt of log.receipts) {
    if (!inRange(receipt.date, range)) continue;
    if (receipt.currency !== settings.currency) {
      summary.otherCurrencyReceiptCount += 1;
      continue;
    }
    summary.receiptCount += 1;
    summary.receiptsTotalMinor += receipt.amountMinor;
    summary.receiptsByCategory[receipt.category] += receipt.amountMinor;
    const counted = worth.receipts.get(receipt.id) ?? 0;
    if (isVehicleCost(receipt)) {
      summary.vehicleCostsMinor += receipt.amountMinor;
      summary.mileageDeductionMinor += counted;
    } else {
      summary.deductibleTotalMinor += counted;
    }
  }

  summary.deductibleTotalMinor += summary.mileageDeductionMinor;
  summary.estimatedSavingsMinor = estimateSavings(summary.deductibleTotalMinor, settings.taxRatePct);
  return summary;
}

export type PeriodKind = 'month' | 'year';

/** The calendar month, or the regional tax year, containing `date`. */
export function rangeFor(kind: PeriodKind, date: IsoDate, settings: Settings): DateRange {
  if (kind === 'month') return monthRangeOf(date);
  const start = REGIONS[settings.region].taxYearStart;
  return taxYearRange(taxYearOf(date, start), start);
}

export const CATEGORY_LABEL: Record<ReceiptCategory, string> = {
  fuel: 'Fuel',
  upkeep: 'Vehicle upkeep',
  tolls: 'Tolls and parking',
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
