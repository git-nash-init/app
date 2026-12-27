import { inRange, type DateRange } from './dates';
import type { Income, Settings } from './types';

export interface Earnings {
  incomeMinor: number;
  deductionsMinor: number;
  /** Negative when more was deducted than earned. */
  profitMinor: number;
  setAsideMinor: number;
  count: number;
  /** Payments in another currency, which are not part of the sums. */
  otherCurrencyCount: number;
}

/** What is left after deductions, and a rough share of it to keep for tax. */
export function earningsOf(income: readonly Income[], deductionsMinor: number, settings: Settings, range: DateRange): Earnings {
  const inPeriod = income.filter((entry) => inRange(entry.date, range));
  const counted = inPeriod.filter((entry) => entry.currency === settings.currency);
  const incomeMinor = counted.reduce((sum, entry) => sum + entry.amountMinor, 0);
  const profitMinor = incomeMinor - deductionsMinor;
  return {
    incomeMinor,
    deductionsMinor,
    profitMinor,
    setAsideMinor: Math.round((Math.max(0, profitMinor) * settings.taxRatePct) / 100),
    count: counted.length,
    otherCurrencyCount: inPeriod.length - counted.length,
  };
}
