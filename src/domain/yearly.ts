import { inRange, isoFromParts, monthName, type DateRange } from './dates';
import { taxYearOf, taxYearRange, type TaxYearStart } from './regions';
import type { IsoDate, Receipt, Settings, Trip } from './types';

export interface MonthPair {
  /** "Apr" */
  label: string;
  current: number;
  previous: number;
}

export interface YearSeries {
  months: MonthPair[];
  total: number;
  /** Last year up to the same day, so a year that is still running is compared fairly. */
  previousSoFar: number;
}

export interface YearComparison {
  /** Metres driven for work. */
  distance: YearSeries;
  /** Receipts in the user's currency, in minor units. */
  spending: YearSeries;
}

/** The twelve months of a tax year. They start on the tax year's own day, so in the UK "Apr" is 6 April to 5 May. */
export function taxMonths(taxYear: number, start: TaxYearStart): { label: string; range: DateRange }[] {
  const starts = Array.from({ length: 13 }, (_, index) => {
    const month = start.month - 1 + index;
    return { month: (month % 12) + 1, iso: isoFromParts(taxYear + Math.floor(month / 12), (month % 12) + 1, start.day) };
  });
  return starts.slice(0, 12).map(({ month, iso }, index) => ({ label: monthName(month, 'short'), range: { from: iso, to: starts[index + 1].iso } }));
}

const yearEarlier = (date: IsoDate): IsoDate => `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`;

function series(items: readonly { date: IsoDate; value: number }[], taxYear: number, start: TaxYearStart, today: IsoDate): YearSeries {
  const current = taxMonths(taxYear, start);
  const previous = taxMonths(taxYear - 1, start);
  const sum = (range: DateRange) => items.reduce((total, item) => total + (inRange(item.date, range) ? item.value : 0), 0);
  const running = taxYearOf(today, start) === taxYear;
  const before = taxYearRange(taxYear - 1, start);
  const cutoff = yearEarlier(today);
  return {
    months: current.map(({ label, range }, index) => ({ label, current: sum(range), previous: sum(previous[index].range) })),
    total: sum(taxYearRange(taxYear, start)),
    previousSoFar: items.reduce(
      (total, item) => total + (inRange(item.date, before) && (!running || item.date <= cutoff) ? item.value : 0),
      0
    ),
  };
}

export function compareYears(
  log: { trips: readonly Trip[]; receipts: readonly Receipt[] },
  settings: Settings,
  start: TaxYearStart,
  taxYear: number,
  today: IsoDate
): YearComparison {
  return {
    distance: series(
      log.trips.filter((trip) => trip.purpose === 'business').map((trip) => ({ date: trip.date, value: trip.distanceM })),
      taxYear,
      start,
      today
    ),
    spending: series(
      log.receipts.filter((receipt) => receipt.currency === settings.currency).map((receipt) => ({ date: receipt.date, value: receipt.amountMinor })),
      taxYear,
      start,
      today
    ),
  };
}

/** "20% more than", "about the same as"; null when there is nothing to compare with. */
export function describeChange({ total, previousSoFar }: YearSeries): string | null {
  if (previousSoFar === 0) return null;
  const change = Math.round(((total - previousSoFar) / previousSoFar) * 100);
  if (Math.abs(change) < 2) return 'about the same as';
  if (total >= previousSoFar * 3) return `${Number((total / previousSoFar).toFixed(1))} times as much as`;
  return `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than`;
}

/** A round number at or a little above the largest value, for the top of a chart. */
export function niceTop(max: number): number {
  if (max <= 0) return 1;
  const unit = 10 ** Math.floor(Math.log10(max));
  const step = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((candidate) => candidate * unit >= max * 0.999999) ?? 10;
  return step * unit;
}
