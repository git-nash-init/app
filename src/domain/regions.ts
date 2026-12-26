import { isoFromParts } from './dates';
import type { DateOrder, DateRange } from './dates';
import type { CurrencyCode, DistanceUnit, IsoDate, RegionCode, Settings } from './types';

export interface RateTier {
  /** Cumulative business distance in the tax year (schedule units) up to which this rate applies. `null` = no limit. */
  upTo: number | null;
  /** Currency per distance unit. */
  rate: number;
}

export interface RatePeriod {
  /** First day the rates apply (inclusive). A period lasts until the next one starts. */
  from: IsoDate;
  tiers: RateTier[];
  note?: string;
}

export interface RateSchedule {
  unit: DistanceUnit;
  /** Tiers reset on this day each year. */
  taxYearStart: { month: number; day: number };
  /** Ascending by `from`. */
  periods: RatePeriod[];
}

export interface RegionPreset {
  code: RegionCode;
  name: string;
  currency: CurrencyCode;
  distanceUnit: DistanceUnit;
  authority: string;
  /** What the authority calls the figure, for UI copy. */
  rateName: string;
  defaultTaxRatePct: number;
  schedule: RateSchedule | null;
  sourceUrl: string | null;
}

/**
 * Official rates, last checked against the sources below on 2026-12-26.
 * Authorities revise these (the IRS did so mid-2026), so every figure can be
 * overridden with a custom rate in Settings. Add new periods at the end.
 */
export const RATES_REVIEWED_ON: IsoDate = '2026-12-26';

export const REGIONS: Record<RegionCode, RegionPreset> = {
  US: {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    distanceUnit: 'mi',
    authority: 'IRS',
    rateName: 'IRS standard mileage rate',
    defaultTaxRatePct: 22,
    sourceUrl: 'https://www.irs.gov/tax-professionals/standard-mileage-rates',
    schedule: {
      unit: 'mi',
      taxYearStart: { month: 1, day: 1 },
      periods: [
        { from: '2024-01-01', tiers: [{ upTo: null, rate: 0.67 }] },
        { from: '2025-01-01', tiers: [{ upTo: null, rate: 0.7 }] },
        { from: '2026-01-01', tiers: [{ upTo: null, rate: 0.725 }], note: 'Notice 2026-10' },
        // Mid-year increase for fuel costs, Announcement 2026-11.
        { from: '2026-07-01', tiers: [{ upTo: null, rate: 0.76 }], note: 'Announcement 2026-11' },
      ],
    },
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    currency: 'GBP',
    distanceUnit: 'mi',
    authority: 'HMRC',
    rateName: 'HMRC mileage allowance',
    defaultTaxRatePct: 20,
    sourceUrl:
      'https://www.gov.uk/government/publications/rates-and-allowances-travel-mileage-and-fuel-allowances',
    schedule: {
      unit: 'mi',
      taxYearStart: { month: 4, day: 6 },
      periods: [
        { from: '2011-04-06', tiers: [{ upTo: 10000, rate: 0.45 }, { upTo: null, rate: 0.25 }] },
        // Backdated to the start of the 2026/27 tax year.
        { from: '2026-04-06', tiers: [{ upTo: 10000, rate: 0.55 }, { upTo: null, rate: 0.25 }] },
        // Announced at Budget 2026; takes effect with the 2027/28 tax year.
        { from: '2027-04-06', tiers: [{ upTo: 10000, rate: 0.55 }, { upTo: null, rate: 0.35 }] },
      ],
    },
  },
  CA: {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    distanceUnit: 'km',
    authority: 'CRA',
    rateName: 'CRA automobile allowance rate',
    defaultTaxRatePct: 20.5,
    sourceUrl:
      'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/benefits-allowances/automobile/automobile-motor-vehicle-allowances/reasonable-kilometre-allowance.html',
    schedule: {
      unit: 'km',
      taxYearStart: { month: 1, day: 1 },
      // Provincial rates. The territories add 4¢/km; users there can set a custom rate.
      periods: [
        { from: '2024-01-01', tiers: [{ upTo: 5000, rate: 0.7 }, { upTo: null, rate: 0.64 }] },
        { from: '2025-01-01', tiers: [{ upTo: 5000, rate: 0.72 }, { upTo: null, rate: 0.66 }] },
        { from: '2026-01-01', tiers: [{ upTo: 5000, rate: 0.73 }, { upTo: null, rate: 0.67 }] },
        // Department of Finance release of 2026-12-22.
        { from: '2027-01-01', tiers: [{ upTo: 5000, rate: 0.77 }, { upTo: null, rate: 0.71 }] },
      ],
    },
  },
  OTHER: {
    code: 'OTHER',
    name: 'Other / custom',
    currency: 'USD',
    distanceUnit: 'km',
    authority: '',
    rateName: 'Custom mileage rate',
    defaultTaxRatePct: 20,
    sourceUrl: null,
    schedule: null,
  },
};

export const REGION_ORDER: readonly RegionCode[] = ['US', 'GB', 'CA', 'OTHER'];

/** Month-first dates for North America, day-first everywhere else. */
export function dateOrderFor(region: RegionCode): DateOrder {
  return region === 'US' || region === 'CA' ? 'mdy' : 'dmy';
}

/** Maps a device region code (ISO 3166-1 alpha-2) to a supported preset. */
export function detectRegion(deviceRegionCode: string | null | undefined): RegionCode {
  const code = deviceRegionCode?.toUpperCase();
  if (code === 'US') return 'US';
  if (code === 'GB' || code === 'UK') return 'GB';
  if (code === 'CA') return 'CA';
  return 'OTHER';
}

const EURO_REGIONS = new Set([
  'AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT',
  'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK',
]);

/** First-launch defaults from the device locale. Everything stays editable in Settings. */
export function defaultSettings(
  deviceRegionCode: string | null | undefined,
  deviceCurrency?: string | null,
  measurementSystem?: string | null
): Settings {
  const region = detectRegion(deviceRegionCode);
  const preset = REGIONS[region];
  if (region !== 'OTHER') {
    return {
      region,
      currency: preset.currency,
      distanceUnit: preset.distanceUnit,
      rateMode: 'regional',
      customRate: latestTopRate(preset.schedule) ?? 0.5,
      taxRatePct: preset.defaultTaxRatePct,
    };
  }
  const code = deviceRegionCode?.toUpperCase() ?? '';
  let currency: CurrencyCode = 'USD';
  if (deviceCurrency === 'EUR' || EURO_REGIONS.has(code)) currency = 'EUR';
  else if (deviceCurrency === 'INR' || code === 'IN') currency = 'INR';
  else if (deviceCurrency === 'AUD' || code === 'AU') currency = 'AUD';
  else if (deviceCurrency === 'GBP') currency = 'GBP';
  else if (deviceCurrency === 'CAD') currency = 'CAD';
  return {
    region: 'OTHER',
    currency,
    distanceUnit: measurementSystem === 'us' || measurementSystem === 'uk' ? 'mi' : 'km',
    rateMode: 'custom',
    customRate: 0.5,
    taxRatePct: preset.defaultTaxRatePct,
  };
}

function latestTopRate(schedule: RateSchedule | null): number | null {
  const last = schedule?.periods[schedule.periods.length - 1];
  return last?.tiers[0]?.rate ?? null;
}

/** The schedule deductions are computed with: the regional table, or the user's flat custom rate. */
export function effectiveSchedule(settings: Settings): RateSchedule {
  const preset = REGIONS[settings.region];
  if (settings.rateMode === 'regional' && preset.schedule) return preset.schedule;
  return {
    unit: settings.distanceUnit,
    taxYearStart: preset.schedule?.taxYearStart ?? { month: 1, day: 1 },
    periods: [{ from: '0001-01-01', tiers: [{ upTo: null, rate: Math.max(0, settings.customRate) }] }],
  };
}

export function periodFor(schedule: RateSchedule, date: IsoDate): RatePeriod {
  let match = schedule.periods[0];
  for (const period of schedule.periods) {
    if (period.from <= date) match = period;
    else break;
  }
  return match;
}

/** The year in which the tax year containing `date` starts. */
export function taxYearOf(date: IsoDate, start: RateSchedule['taxYearStart']): number {
  const year = Number(date.slice(0, 4));
  return date >= isoFromParts(year, start.month, start.day) ? year : year - 1;
}

export function taxYearRange(taxYear: number, start: RateSchedule['taxYearStart']): DateRange {
  return {
    from: isoFromParts(taxYear, start.month, start.day),
    to: isoFromParts(taxYear + 1, start.month, start.day),
  };
}

/** "2026" for calendar tax years, "2026/27" for split ones such as the UK's. */
export function taxYearLabel(taxYear: number, start: RateSchedule['taxYearStart']): string {
  if (start.month === 1 && start.day === 1) return String(taxYear);
  return `${taxYear}/${String((taxYear + 1) % 100).padStart(2, '0')}`;
}
