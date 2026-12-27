import { rangeFor, summarise } from '@/domain/summary';
import { buildReport, csvCell, escapeHtml, reportToCsv, reportToHtml } from '@/domain/report';
import { defaultSettings , dateOrderFor } from '@/domain/regions';
import type { Receipt, Trip } from '@/domain/types';
import { formatDistance, formatMoney, formatRate, parseDecimal, unitToMetres } from '@/domain/units';
import { formatDate, isValidIsoDate, lastDayOf, monthRange, setDateOrder } from '@/domain/dates';

const stamp = '2026-12-01T00:00:00.000Z';
let id = 1;
const trip = (date: string, miles: number, purpose: Trip['purpose'] = 'business', extra: Partial<Trip> = {}): Trip => ({
  id: id++, uuid: `t${id}`, date, startLabel: 'Home', endLabel: 'Client', purpose,
  distanceM: unitToMetres(miles, 'mi'), durationS: null, source: 'manual', notes: '', vehicleId: null, clientId: null,
  createdAt: stamp, updatedAt: stamp, ...extra,
});
const receipt = (date: string, amountMinor: number, category: Receipt['category'], extra: Partial<Receipt> = {}): Receipt => ({
  id: id++, uuid: `r${id}`, date, merchant: 'Shop', amountMinor, currency: 'USD', category, notes: '',
  imageFile: null, ocrText: null, needsReview: false, vehicleId: null, clientId: null, gstNumber: null, gstMinor: null, createdAt: stamp, updatedAt: stamp, ...extra,
});

const settings = defaultSettings('US');

describe('summarise', () => {
  const trips = [
    trip('2026-11-30', 100),
    trip('2026-12-02', 10),
    trip('2026-12-05', 20, 'personal'),
    trip('2026-12-10', 30),
  ];
  const receipts = [
    receipt('2026-12-03', 4000, 'fuel'),
    receipt('2026-12-04', 2500, 'meals'),
    receipt('2026-12-06', 9999, 'software'),
    receipt('2026-12-07', 1000, 'other', { currency: 'EUR' }),
    receipt('2026-11-01', 5000, 'tools'),
  ];

  const log = { trips, receipts, vehicles: [], readings: [] };

  it('totals only what falls inside the month', () => {
    const s = summarise(log, settings, rangeFor('month', '2026-12-24', settings));
    expect(s.tripCount).toBe(3);
    expect(s.businessTripCount).toBe(2);
    expect(s.businessDistanceM).toBe(unitToMetres(10, 'mi') + unitToMetres(30, 'mi'));
    expect(s.personalDistanceM).toBe(unitToMetres(20, 'mi'));
    expect(s.mileageDeductionMinor).toBe(760 + 2280);
    expect(s.receiptCount).toBe(3);
    expect(s.receiptsTotalMinor).toBe(4000 + 2500 + 9999);
    expect(s.receiptsByCategory.fuel).toBe(4000);
    expect(s.otherCurrencyReceiptCount).toBe(1);
  });

  it('leaves fuel out of the savings estimate because the mileage rate covers it', () => {
    const s = summarise(log, settings, rangeFor('month', '2026-12-24', settings));
    expect(s.deductibleTotalMinor).toBe(3040 + 2500 + 9999);
    expect(s.estimatedSavingsMinor).toBe(Math.round((3040 + 2500 + 9999) * 0.22));
  });

  it('uses the regional tax year for the yearly view', () => {
    expect(rangeFor('year', '2026-12-24', settings)).toEqual({ from: '2026-01-01', to: '2027-01-01' });
    expect(rangeFor('year', '2026-12-24', defaultSettings('GB'))).toEqual({ from: '2026-04-06', to: '2027-04-06' });
    expect(rangeFor('year', '2026-03-01', defaultSettings('GB'))).toEqual({ from: '2025-04-06', to: '2026-04-06' });
  });
});

describe('report output', () => {
  const trips = [trip('2026-12-02', 10, 'business', { notes: '=HYPERLINK("http://x")', endLabel: 'Acme, Inc.' })];
  const receipts = [receipt('2026-12-03', 1250, 'meals', { merchant: 'Joe\'s "Diner" <b>', notes: 'line1\nline2' })];
  const report = buildReport({ trips, receipts, vehicles: [], readings: [] }, settings, monthRange(2026, 12), 'December 2026', '24 Dec 2026');

  it('escapes CSV cells and neutralises formulas', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('-5')).toBe("'-5");
    expect(csvCell(12.5)).toBe('12.5');
  });

  it('produces a CSV with both sections and totals', () => {
    const csv = reportToCsv(report);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Period,2026-12-01 to 2026-12-31');
    expect(csv).toContain('2026-12-02,Home,"Acme, Inc.",Business,10.00,7.60,Manual,"\'=HYPERLINK(""http://x"")"');
    expect(csv).toContain('2026-12-03,"Joe\'s ""Diner"" <b>",Meals,12.50,USD,"line1\nline2"');
    expect(csv).toContain('Total business,,,,10.00,7.60,,');
    expect(csv.split('\r\n').length).toBeGreaterThan(10);
  });

  it('escapes HTML in the PDF source', () => {
    const html = reportToHtml(report);
    expect(html).toContain('Joe&#39;s &quot;Diner&quot; &lt;b&gt;');
    expect(html).not.toContain('<b>');
    expect(html).toContain('$7.60');
    expect(html).toContain('1 Dec 2026 – 31 Dec 2026');
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
  });

  it('states when a period is empty', () => {
    const empty = buildReport({ trips: [], receipts: [], vehicles: [], readings: [] }, settings, monthRange(2026, 1), 'January 2026', '24 Dec 2026');
    const html = reportToHtml(empty);
    expect(html).toContain('No trips in this period.');
    expect(html).toContain('No receipts in this period.');
  });
});

describe('formatting helpers', () => {
  it('formats money, distance and rates', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatMoney(-50, 'GBP')).toBe('-£0.50');
    expect(formatMoney(5, 'EUR', { symbol: false })).toBe('0.05');
    expect(formatDistance(unitToMetres(12.34, 'mi'), 'mi')).toBe('12.3 mi');
    expect(formatDistance(unitToMetres(1234.5, 'km'), 'km')).toBe('1,235 km');
    expect(formatRate(0.725, 'USD', 'mi')).toBe('$0.725/mi');
    expect(formatRate(0.7, 'USD', 'mi')).toBe('$0.70/mi');
  });

  it('parses typed decimals in either convention', () => {
    expect(parseDecimal('12.5')).toBe(12.5);
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal('1,234.50')).toBe(1234.5);
    expect(parseDecimal('1.234,50')).toBe(1234.5);
    expect(parseDecimal('1,234')).toBe(1234);
    expect(parseDecimal('$ 40')).toBe(40);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('-3')).toBeNull();
    expect(parseDecimal('1.2.3')).toBeNull();
  });

  it('validates and formats dates without timezone drift', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-2-3')).toBe(false);
    expect(formatDate('2026-03-03', { weekday: true })).toBe('Tue, 3 Mar 2026');
    expect(monthRange(2026, 12)).toEqual({ from: '2026-12-01', to: '2027-01-01' });
  });
});

describe('regional date order', () => {
  afterEach(() => setDateOrder('dmy'));

  it('writes month-first dates for North America and day-first elsewhere', () => {
    expect(dateOrderFor('US')).toBe('mdy');
    expect(dateOrderFor('CA')).toBe('mdy');
    expect(dateOrderFor('GB')).toBe('dmy');
    expect(dateOrderFor('OTHER')).toBe('dmy');
    setDateOrder('mdy');
    expect(formatDate('2026-03-03', { weekday: true })).toBe('Tue, Mar 3, 2026');
    expect(formatDate('2026-03-03', { year: false })).toBe('Mar 3');
  });

  it('finds the last day inside a range across month and year ends', () => {
    expect(lastDayOf(monthRange(2026, 12))).toBe('2026-12-31');
    expect(lastDayOf(monthRange(2028, 2))).toBe('2028-02-29');
  });
});
