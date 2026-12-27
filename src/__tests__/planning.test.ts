import {
  byLastUse,
  compareYears,
  defaultSettings,
  describeChange,
  describeReminders,
  earningsOf,
  formatTime,
  isRegular,
  lastDistance,
  niceTop,
  REGIONS,
  sanitiseReminders,
  suggestPlaces,
  taxMonths,
  type SavedTrip,
} from '@/domain';
import { anIncome, aReceipt, aTrip, km } from '@/testing/builders';

const between = (startLabel: string, endLabel: string, date = '2026-05-01', distance = 10) => aTrip(date, km(distance), { startLabel, endLabel });

describe('repeat trips', () => {
  const trips = [between('Home', 'office', '2026-06-02', 9), between('Office', 'Airport', '2026-06-01', 31), between('Home', 'Office'), between('Home', 'Cafe')];

  it('suggests saved places first, then the most used', () => {
    expect(suggestPlaces(trips, [{ name: 'Depot' }], '', '')).toEqual(['Depot', 'Home', 'office', 'Airport']);
    expect(suggestPlaces(trips, [], 'air', '')).toEqual(['Airport']);
    expect(suggestPlaces(trips, [], '', 'HOME')).not.toContain('Home');
    expect(suggestPlaces(trips, [], 'Home', '')).toEqual([]);
    // From the airport you go to the office, whatever else is saved.
    expect(suggestPlaces(trips, [{ name: 'Depot' }], '', 'Airport')).toEqual(['office', 'Depot', 'Home', 'Cafe']);
  });

  it('knows the distance of a route in both directions, latest first', () => {
    expect(lastDistance(trips, 'home', 'Office ')).toBe(km(9));
    expect(lastDistance(trips, 'Airport', 'Office')).toBe(km(31));
    expect(lastDistance(trips, 'Home', '')).toBeNull();
    expect(lastDistance(trips, 'Home', 'Moon')).toBeNull();
  });

  it('recognises and orders regular trips', () => {
    const saved = (id: number, startLabel: string, endLabel: string, distance: number): SavedTrip => ({
      id, uuid: String(id), createdAt: '', updatedAt: '', startLabel, endLabel, purpose: 'business', distanceM: km(distance), vehicleId: null, clientId: null, notes: '',
    });
    const office = saved(1, 'Home', 'Office', 9);
    const airport = saved(2, 'Office', 'Airport', 31);
    expect(isRegular([office], trips[0])).toBe(true);
    expect(isRegular([office], trips[2])).toBe(false);
    expect(isRegular([office], { ...trips[0], purpose: 'personal' })).toBe(false);
    expect(byLastUse([airport, office, saved(3, 'A', 'B', 1)], trips).map((entry) => entry.id)).toEqual([1, 2, 3]);
  });
});

describe('earnings', () => {
  const settings = { ...defaultSettings('IN'), taxRatePct: 20 };
  const range = { from: '2026-04-01', to: '2027-04-01' };

  it('takes deductions off income and keeps a share for tax', () => {
    const income = [anIncome('2026-04-01', 1000000), anIncome('2027-03-31', 500000), anIncome('2027-04-01', 999), anIncome('2026-05-01', 700, { currency: 'USD' })];
    expect(earningsOf(income, 300000, settings, range)).toEqual({
      incomeMinor: 1500000, deductionsMinor: 300000, profitMinor: 1200000, setAsideMinor: 240000, count: 2, otherCurrencyCount: 1,
    });
  });

  it('sets nothing aside for a loss', () => {
    expect(earningsOf([anIncome('2026-04-01', 100)], 500, settings, range)).toMatchObject({ profitMinor: -400, setAsideMinor: 0 });
  });
});

describe('year against year', () => {
  const start = REGIONS.IN.taxYearStart;
  const log = {
    trips: [aTrip('2026-04-01', km(120)), aTrip('2026-12-05', km(60)), aTrip('2025-04-10', km(100)), aTrip('2026-02-10', km(500)), aTrip('2026-06-01', km(9), { purpose: 'personal' })],
    receipts: [aReceipt('2026-03-31', 5000, 'meals'), aReceipt('2026-04-01', 7000, 'meals'), aReceipt('2026-04-02', 7000, 'meals', { currency: 'USD' })],
  };

  it('compares month by month, and the running year only up to today', () => {
    const { distance, spending } = compareYears(log, defaultSettings('IN'), start, 2026, '2026-12-27');
    expect(distance.months[0]).toEqual({ label: 'Apr', current: km(120), previous: km(100) });
    expect(distance.months[8]).toEqual({ label: 'Dec', current: km(60), previous: 0 });
    expect(distance.months[10].previous).toBe(km(500));
    expect(distance.total).toBe(km(180));
    expect(distance.previousSoFar).toBe(km(100));
    expect(describeChange(distance)).toBe('80% more than');
    expect(spending.months[11].previous).toBe(5000);
    expect(spending.total).toBe(7000);
    expect(describeChange(spending)).toBeNull();
  });

  it('compares a finished year in full', () => {
    expect(compareYears(log, defaultSettings('IN'), start, 2025, '2026-12-27').distance.total).toBe(km(600));
  });

  it('starts UK months on the 6th', () => {
    const months = taxMonths(2026, REGIONS.GB.taxYearStart);
    expect(months[0]).toEqual({ label: 'Apr', range: { from: '2026-04-06', to: '2026-05-06' } });
    expect(months[11]).toEqual({ label: 'Mar', range: { from: '2027-03-06', to: '2027-04-06' } });
  });

  it('finds a round top for the chart', () => {
    expect([0, 7, 101, 1200, 4100, 9999].map(niceTop)).toEqual([1, 8, 150, 1500, 5000, 10000]);
  });
});

describe('reminders', () => {
  it('writes the schedule the way people say it', () => {
    const at = { enabled: true, repayments: false, hour: 18, minute: 5 };
    expect(describeReminders({ ...at, days: [2, 3, 4, 5, 6] }, false)).toBe('Weekdays at 18:05');
    expect(describeReminders({ ...at, days: [1, 2, 3, 4, 5, 6, 7] }, true)).toBe('Every day at 6:05 pm');
    expect(describeReminders({ ...at, days: [5, 2] }, false)).toBe('Mon and Thu at 18:05');
    expect(describeReminders({ ...at, enabled: false, days: [2] }, false)).toBe('Off');
    expect(formatTime(0, 0, true)).toBe('12:00 am');
  });

  it('repairs a damaged setting', () => {
    expect(sanitiseReminders(null)).toMatchObject({ enabled: false, hour: 18 });
    expect(sanitiseReminders({ enabled: true, days: [], hour: 99 })).toMatchObject({ enabled: false, hour: 18 });
    expect(sanitiseReminders({ enabled: true, days: [2, 2, 9] }).days).toEqual([2]);
  });
});
