import { isoFromParts } from './dates';
import type { DateOrder, DateRange } from './dates';
import type { CurrencyCode, DistanceUnit, IsoDate, RateMode, RegionCode, Settings, Vehicle, VehicleKind } from './types';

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

export interface TaxYearStart {
  month: number;
  day: number;
  /** Between the two years of a split tax year: 2026/27 in the UK, 2026-27 in India. */
  separator?: '/' | '-';
}

export interface RateSchedule {
  unit: DistanceUnit;
  /** Tiers reset on this day each year. */
  taxYearStart: TaxYearStart;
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
  taxYearStart: TaxYearStart;
  /** The ways of valuing driving that make sense here, the usual one first. */
  rateModes: readonly RateMode[];
  schedule: RateSchedule | null;
  /** Vehicles the published car rate applies to. */
  covers: readonly VehicleKind[];
  /** Published rates for other vehicles. */
  otherSchedules?: Partial<Record<VehicleKind, RateSchedule>>;
  sourceUrl: string | null;
}

/**
 * Official rates, last checked against the sources below on 2026-12-26.
 * Authorities revise these (the IRS did so mid-2026), so every figure can be
 * overridden with a custom rate in Settings. Add new periods at the end.
 */
export const RATES_REVIEWED_ON: IsoDate = '2026-12-26';

const CALENDAR_YEAR: TaxYearStart = { month: 1, day: 1 };
const UK_YEAR: TaxYearStart = { month: 4, day: 6, separator: '/' };
const INDIAN_YEAR: TaxYearStart = { month: 4, day: 1, separator: '-' };

export const REGIONS: Record<RegionCode, RegionPreset> = {
  US: {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    distanceUnit: 'mi',
    authority: 'IRS',
    rateName: 'IRS standard mileage rate',
    defaultTaxRatePct: 22,
    taxYearStart: CALENDAR_YEAR,
    rateModes: ['regional', 'custom'],
    // IRS Publication 463: "car" includes a van, pickup or panel truck.
    covers: ['car', 'van'],
    sourceUrl: 'https://www.irs.gov/tax-professionals/standard-mileage-rates',
    schedule: {
      unit: 'mi',
      taxYearStart: CALENDAR_YEAR,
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
    taxYearStart: UK_YEAR,
    rateModes: ['regional', 'custom'],
    covers: ['car', 'van'],
    // HMRC's flat rate for the self-employed (BIM75005). Its 20p bicycle rate is for employees only.
    otherSchedules: {
      motorbike: { unit: 'mi', taxYearStart: UK_YEAR, periods: [{ from: '2013-04-06', tiers: [{ upTo: null, rate: 0.24 }] }] },
    },
    sourceUrl:
      'https://www.gov.uk/government/publications/rates-and-allowances-travel-mileage-and-fuel-allowances',
    schedule: {
      unit: 'mi',
      taxYearStart: UK_YEAR,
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
    taxYearStart: CALENDAR_YEAR,
    rateModes: ['regional', 'custom'],
    // The CRA uses the same rates for motor vehicles that are not automobiles.
    covers: ['car', 'van', 'motorbike'],
    sourceUrl:
      'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/benefits-allowances/automobile/automobile-motor-vehicle-allowances/reasonable-kilometre-allowance.html',
    schedule: {
      unit: 'km',
      taxYearStart: CALENDAR_YEAR,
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
  IN: {
    code: 'IN',
    name: 'India',
    currency: 'INR',
    distanceUnit: 'km',
    authority: '',
    rateName: 'Custom mileage rate',
    // Low on purpose: many self-employed people here pay little or no income tax.
    defaultTaxRatePct: 10,
    taxYearStart: INDIAN_YEAR,
    // There is no official rate per km for the self-employed, so there is no schedule and nothing is called official.
    rateModes: ['actual', 'custom'],
    covers: [],
    sourceUrl: null,
    schedule: null,
  },
  OTHER: {
    code: 'OTHER',
    name: 'Other / custom',
    currency: 'USD',
    distanceUnit: 'km',
    authority: '',
    rateName: 'Custom mileage rate',
    defaultTaxRatePct: 20,
    taxYearStart: CALENDAR_YEAR,
    rateModes: ['custom'],
    covers: [],
    sourceUrl: null,
    schedule: null,
  },
};

export const REGION_ORDER: readonly RegionCode[] = ['US', 'GB', 'CA', 'IN', 'OTHER'];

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
  if (code === 'IN') return 'IN';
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
      rateMode: preset.rateModes[0],
      // Zero where nothing is published: an invented figure could be mistaken for an official one.
      customRate: latestTopRate(preset.schedule) ?? 0,
      taxRatePct: preset.defaultTaxRatePct,
    };
  }
  const code = deviceRegionCode?.toUpperCase() ?? '';
  let currency: CurrencyCode = 'USD';
  if (deviceCurrency === 'EUR' || EURO_REGIONS.has(code)) currency = 'EUR';
  else if (deviceCurrency === 'INR') currency = 'INR';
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
  return flatSchedule(settings, settings.customRate);
}

function flatSchedule(settings: Settings, rate: number): RateSchedule {
  return {
    unit: settings.distanceUnit,
    taxYearStart: REGIONS[settings.region].taxYearStart,
    periods: [{ from: '0001-01-01', tiers: [{ upTo: null, rate: Math.max(0, rate) }] }],
  };
}

export interface VehicleSchedule {
  schedule: RateSchedule;
  /** Vehicles with the same key share one running total, as HMRC's 10,000 miles do across cars. */
  key: string;
  /** False when no published rate covers this kind of vehicle and the user has not set one. */
  covered: boolean;
}

/** The rates that apply to one vehicle. Without a vehicle, a trip counts as a car. */
export function scheduleForVehicle(settings: Settings, vehicle: Pick<Vehicle, 'id' | 'kind' | 'ownRate'> | null): VehicleSchedule {
  if (vehicle && vehicle.ownRate !== null) {
    return { schedule: flatSchedule(settings, vehicle.ownRate), key: `own-${vehicle.id}`, covered: true };
  }
  const preset = REGIONS[settings.region];
  if (settings.rateMode !== 'regional' || !preset.schedule) {
    return { schedule: effectiveSchedule(settings), key: 'general', covered: true };
  }
  const kind = vehicle?.kind ?? 'car';
  if (preset.covers.includes(kind)) return { schedule: preset.schedule, key: 'general', covered: true };
  const other = preset.otherSchedules?.[kind];
  if (other) return { schedule: other, key: kind, covered: true };
  return { schedule: flatSchedule(settings, 0), key: `none-${kind}`, covered: false };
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
export function taxYearOf(date: IsoDate, start: TaxYearStart): number {
  const year = Number(date.slice(0, 4));
  return date >= isoFromParts(year, start.month, start.day) ? year : year - 1;
}

export function taxYearRange(taxYear: number, start: TaxYearStart): DateRange {
  return {
    from: isoFromParts(taxYear, start.month, start.day),
    to: isoFromParts(taxYear + 1, start.month, start.day),
  };
}

/** "2026" for calendar tax years, "2026/27" or "2026-27" for split ones. */
export function taxYearLabel(taxYear: number, start: TaxYearStart): string {
  if (start.month === 1 && start.day === 1) return String(taxYear);
  return `${taxYear}${start.separator ?? '/'}${String((taxYear + 1) % 100).padStart(2, '0')}`;
}
