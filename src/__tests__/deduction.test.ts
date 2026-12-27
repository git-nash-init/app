import { computeTripDeductions, previewDeduction } from '@/domain/deduction';
import { defaultSettings, effectiveSchedule, REGIONS, taxYearLabel, taxYearOf, taxYearRange } from '@/domain/regions';
import type { Trip } from '@/domain/types';
import { unitToMetres } from '@/domain/units';

let nextId = 1;
function trip(date: string, distance: number, unit: 'mi' | 'km', purpose: Trip['purpose'] = 'business') {
  return { id: nextId++, date, purpose, distanceM: unitToMetres(distance, unit) };
}

const US = REGIONS.US.schedule!;
const GB = REGIONS.GB.schedule!;
const CA = REGIONS.CA.schedule!;

describe('US standard mileage rate', () => {
  it('applies the rate in force on the trip date, including the mid-2026 increase', () => {
    const before = trip('2026-06-30', 100, 'mi');
    const after = trip('2026-07-01', 100, 'mi');
    const result = computeTripDeductions([before, after], US);
    expect(result.get(before.id)).toBe(7250);
    expect(result.get(after.id)).toBe(7600);
  });

  it('carries the latest published rate forward into later years', () => {
    const t = trip('2027-03-01', 10, 'mi');
    expect(computeTripDeductions([t], US).get(t.id)).toBe(760);
  });

  it('gives personal trips no deduction', () => {
    const t = trip('2026-02-01', 50, 'mi', 'personal');
    expect(computeTripDeductions([t], US).has(t.id)).toBe(false);
  });
});

describe('UK mileage allowance tiers', () => {
  it('splits a trip that crosses the 10,000 mile threshold', () => {
    const first = trip('2026-05-01', 9990, 'mi');
    const crossing = trip('2026-05-02', 20, 'mi');
    const result = computeTripDeductions([crossing, first], GB);
    expect(result.get(first.id)).toBe(Math.round(9990 * 0.55 * 100));
    // 10 miles at 55p + 10 miles at 25p
    expect(result.get(crossing.id)).toBe(550 + 250);
  });

  it('resets the threshold on 6 April, not 1 January', () => {
    const oldYear = trip('2027-04-05', 10000, 'mi');
    const newYear = trip('2027-04-06', 100, 'mi');
    const result = computeTripDeductions([oldYear, newYear], GB);
    expect(result.get(newYear.id)).toBe(5500);
    expect(taxYearOf('2027-04-05', GB.taxYearStart)).toBe(2026);
    expect(taxYearOf('2027-04-06', GB.taxYearStart)).toBe(2027);
  });

  it('uses 45p before April 2026 and 35p above the threshold from April 2027', () => {
    const old = trip('2026-04-05', 10, 'mi');
    expect(computeTripDeductions([old], GB).get(old.id)).toBe(450);
    const bulk = trip('2027-05-01', 10000, 'mi');
    const extra = trip('2027-05-02', 10, 'mi');
    expect(computeTripDeductions([bulk, extra], GB).get(extra.id)).toBe(350);
  });

  it('labels split tax years', () => {
    expect(taxYearLabel(2026, GB.taxYearStart)).toBe('2026/27');
    expect(taxYearLabel(2026, US.taxYearStart)).toBe('2026');
    expect(taxYearRange(2026, GB.taxYearStart)).toEqual({ from: '2026-04-06', to: '2027-04-06' });
  });
});

describe('Canada per-kilometre rate', () => {
  it('drops to the lower rate after 5,000 km in the calendar year', () => {
    const first = trip('2026-02-01', 4900, 'km');
    const crossing = trip('2026-03-01', 200, 'km');
    const result = computeTripDeductions([first, crossing], CA);
    // 100 km at 73¢ + 100 km at 67¢
    expect(result.get(crossing.id)).toBe(7300 + 6700);
  });

  it('uses the 2027 rates from 1 January 2027, starting the year at the higher tier', () => {
    const before = trip('2026-12-31', 6000, 'km');
    const after = trip('2027-01-01', 100, 'km');
    expect(computeTripDeductions([before, after], CA).get(after.id)).toBe(7700);
  });
});

describe('custom rate', () => {
  it('uses the flat custom rate in the user unit', () => {
    const settings = { ...defaultSettings('DE', 'EUR', 'metric'), customRate: 0.3 };
    expect(settings).toMatchObject({ region: 'OTHER', currency: 'EUR', distanceUnit: 'km', rateMode: 'custom' });
    const t = trip('2026-08-01', 150, 'km');
    expect(computeTripDeductions([t], effectiveSchedule(settings)).get(t.id)).toBe(4500);
  });

  it('overrides the regional table when chosen', () => {
    const settings = { ...defaultSettings('US'), rateMode: 'custom' as const, customRate: 0.5 };
    const t = trip('2026-08-01', 10, 'mi');
    expect(computeTripDeductions([t], effectiveSchedule(settings)).get(t.id)).toBe(500);
  });
});

describe('previewDeduction', () => {
  it('accounts for distance already logged this tax year', () => {
    const logged = [trip('2026-05-01', 9995, 'mi')];
    const preview = previewDeduction(
      logged,
      { date: '2026-06-01', purpose: 'business', distanceM: unitToMetres(10, 'mi') },
      GB
    );
    expect(preview).toBe(275 + 125);
  });

  it('is zero for personal trips', () => {
    expect(previewDeduction([], { date: '2026-06-01', purpose: 'personal', distanceM: 5000 }, US)).toBe(0);
  });
});

describe('region detection', () => {
  it('maps device locales to presets', () => {
    expect(defaultSettings('US')).toMatchObject({ region: 'US', currency: 'USD', distanceUnit: 'mi', rateMode: 'regional' });
    expect(defaultSettings('GB')).toMatchObject({ region: 'GB', currency: 'GBP', distanceUnit: 'mi' });
    expect(defaultSettings('CA')).toMatchObject({ region: 'CA', currency: 'CAD', distanceUnit: 'km' });
    expect(defaultSettings('IN', 'INR', 'metric')).toMatchObject({ region: 'IN', currency: 'INR', distanceUnit: 'km', rateMode: 'actual', customRate: 0 });
    expect(defaultSettings('AU', 'AUD', 'metric')).toMatchObject({ currency: 'AUD' });
    expect(defaultSettings(null)).toMatchObject({ region: 'OTHER', currency: 'USD', rateMode: 'custom' });
  });
});
