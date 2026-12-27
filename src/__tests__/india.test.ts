import {
  buildReport, defaultSettings, effectiveSchedule, formatMoney, previewTrip, rangeFor, reportPeriod, reportToCsv, reportToHtml,
  summarise, taxYearLabel, taxYearOf, tripsWorth, vehicleCostsFor, worthOf, REGIONS, type LogBook,
} from '@/domain';
import { aClient, aReading, aReceipt, aTrip, aVehicle, km, mi } from '@/testing/builders';

const india = defaultSettings('IN');
const start = REGIONS.IN.taxYearStart;
const log = (part: Partial<LogBook>): LogBook => ({ trips: [], receipts: [], vehicles: [], readings: [], ...part });

describe('India', () => {
  it('starts with rupees, kilometres and actual costs, and no invented rate', () => {
    expect(india).toEqual({ region: 'IN', currency: 'INR', distanceUnit: 'km', rateMode: 'actual', customRate: 0, taxRatePct: 10 });
  });

  it('changes tax year between 31 March and 1 April', () => {
    expect(taxYearOf('2027-03-31', start)).toBe(2026);
    expect(taxYearOf('2027-04-01', start)).toBe(2027);
    expect(taxYearLabel(2026, start)).toBe('2026-27');
    expect(rangeFor('year', '2027-03-31', india)).toEqual({ from: '2026-04-01', to: '2027-04-01' });
    expect(reportPeriod('year', 1, '2027-04-01', start).label).toBe('Tax year 2026-27');
  });

  it('groups rupees in lakhs and crores', () => {
    expect(formatMoney(12500000, 'INR')).toBe('₹1,25,000.00');
    expect(formatMoney(1234567890, 'INR')).toBe('₹1,23,45,678.90');
    expect(formatMoney(99900, 'INR')).toBe('₹999.00');
    expect(formatMoney(100000, 'INR')).toBe('₹1,000.00');
    expect(formatMoney(-1000000, 'INR')).toBe('-₹10,000.00');
    expect(formatMoney(12500000, 'USD')).toBe('$125,000.00');
  });
});

describe('actual costs', () => {
  const bike = aVehicle('motorbike', { isDefault: true });

  it('takes the work share of fuel and upkeep, by trips logged when there are no readings', () => {
    const book = log({
      trips: [aTrip('2026-05-01', km(300)), aTrip('2026-05-02', km(100), { purpose: 'personal' })],
      receipts: [aReceipt('2026-05-03', 100000, 'fuel'), aReceipt('2026-06-03', 40000, 'upkeep'), aReceipt('2026-06-04', 5000, 'tolls')],
    });
    const summary = summarise(book, india, rangeFor('year', '2026-06-10', india));
    expect(summary.mileageDeductionMinor).toBe(75000 + 30000);
    expect(summary.vehicleCostsMinor).toBe(140000);
    expect(summary.deductibleTotalMinor).toBe(105000 + 5000);
    expect(worthOf(book, india).trips.size).toBe(0);
    // A month's costs use the share for the whole tax year so far.
    expect(summarise(book, india, rangeFor('month', '2026-06-10', india)).mileageDeductionMinor).toBe(30000);
  });

  it('prefers odometer readings, and compares them only with the trips between them', () => {
    const book = log({
      vehicles: [bike],
      trips: [aTrip('2026-04-05', km(500)), aTrip('2026-05-10', km(200)), aTrip('2026-05-20', km(50), { purpose: 'personal' })],
      readings: [aReading(bike.id, '2026-05-01', km(12000)), aReading(bike.id, '2026-05-31', km(12400))],
      receipts: [aReceipt('2026-04-10', 80000, 'fuel')],
    });
    const [costs] = vehicleCostsFor(book, start, '2026-06-01', 'INR');
    expect(costs).toMatchObject({ source: 'odometer', workM: km(200), totalM: km(400), share: 0.5, deductibleMinor: 40000, overLogged: false });
  });

  it('never claims more than everything, and flags a log longer than the odometer', () => {
    const book = log({
      vehicles: [bike],
      trips: [aTrip('2026-05-10', km(900))],
      readings: [aReading(bike.id, '2026-05-01', km(100)), aReading(bike.id, '2026-05-31', km(400))],
      receipts: [aReceipt('2026-05-10', 80000, 'fuel')],
    });
    expect(vehicleCostsFor(book, start, '2026-05-31', 'INR')[0]).toMatchObject({ share: 1, overLogged: true, deductibleMinor: 80000 });
  });

  it('ignores readings taken on the same day', () => {
    const book = log({
      vehicles: [bike],
      trips: [aTrip('2026-05-10', km(24))],
      readings: [aReading(bike.id, '2026-05-10', km(12400)), aReading(bike.id, '2026-05-10', km(12500))],
    });
    expect(vehicleCostsFor(book, start, '2026-05-31', 'INR')[0].source).toBe('logged');
  });

  it('deducts nothing until there is driving to compare with', () => {
    const book = log({ receipts: [aReceipt('2026-05-10', 80000, 'fuel')] });
    expect(summarise(book, india, rangeFor('year', '2026-05-31', india)).deductibleTotalMinor).toBe(0);
    expect(vehicleCostsFor(book, start, '2026-05-31', 'INR')[0].source).toBe('none');
  });

  it('keeps vehicles and tax years apart, and gives unassigned entries to the default vehicle', () => {
    const car = aVehicle('car');
    const book = log({
      vehicles: [bike, car],
      trips: [
        aTrip('2026-05-01', km(100)),
        aTrip('2026-05-02', km(100), { vehicleId: car.id }),
        aTrip('2026-05-02', km(300), { vehicleId: car.id, purpose: 'personal' }),
        aTrip('2027-04-01', km(10), { vehicleId: car.id }),
      ],
      receipts: [
        aReceipt('2027-03-31', 100000, 'fuel', { vehicleId: car.id }),
        aReceipt('2027-04-01', 100000, 'fuel', { vehicleId: car.id }),
        aReceipt('2026-05-05', 20000, 'fuel'),
      ],
    });
    const { receipts } = worthOf(book, india);
    expect([...receipts.values()]).toEqual([25000, 100000, 20000]);
  });

  it('explains itself in the report', () => {
    const book = log({
      vehicles: [bike],
      trips: [aTrip('2026-05-01', km(300), { vehicleId: bike.id }), aTrip('2026-05-02', km(100), { purpose: 'personal' })],
      receipts: [aReceipt('2026-05-03', 1250000, 'fuel')],
    });
    const report = buildReport(book, india, rangeFor('year', '2026-06-01', india), 'Tax year 2026-27 report', '1 Jun 2026');
    const html = reportToHtml(report);
    expect(html).toContain('75% for work, by trips logged');
    expect(html).toContain('₹9,375.00');
    expect(html).toContain('no official rate per km');
    expect(html).not.toContain('<th class="num">Deduction</th>');
    const csv = reportToCsv(report);
    expect(csv).toContain('motorbike,12500.00,0.00,300.00,400.00,75%,Trips logged,9375.00');
    expect(csv).toContain('2026-05-01,Home,Client,Business,300.00,Manual,,motorbike');
  });
});

describe('rates by vehicle', () => {
  const uk = defaultSettings('GB');
  const us = defaultSettings('US');
  const bike = aVehicle('motorbike');
  const van = aVehicle('van');

  it('pays 24p for UK motorbikes, outside the 10,000 mile limit for cars and vans', () => {
    const byBike = aTrip('2026-05-01', mi(12000), { vehicleId: bike.id });
    const byVan = aTrip('2026-05-02', mi(9990), { vehicleId: van.id });
    const byCar = aTrip('2026-05-03', mi(20));
    const worth = tripsWorth([byBike, byVan, byCar], uk, [bike, van]);
    expect(worth.get(byBike.id)).toBe(288000);
    expect(worth.get(byCar.id)).toBe(550 + 250);
  });

  it('gives no deduction where no published rate applies, until the user sets one', () => {
    const trip = { date: '2026-08-01', purpose: 'business' as const, distanceM: mi(10), vehicleId: bike.id };
    expect(previewTrip([], trip, us, [bike])).toBe(0);
    expect(previewTrip([], trip, us, [{ ...bike, ownRate: 0.4 }])).toBe(400);
    expect(previewTrip([], { ...trip, vehicleId: null }, us, [bike])).toBe(760);
  });

  it('uses the general own rate unless a vehicle has one', () => {
    const own = { ...india, rateMode: 'custom' as const, customRate: 12 };
    const trip = { date: '2026-08-01', purpose: 'business' as const, distanceM: km(10), vehicleId: bike.id };
    expect(previewTrip([], trip, own, [bike])).toBe(12000);
    expect(previewTrip([], trip, own, [{ ...bike, ownRate: 5 }])).toBe(5000);
    expect(effectiveSchedule(own).taxYearStart).toEqual(start);
  });
});

describe('client claims', () => {
  const acme = aClient('Acme <Pvt> Ltd', 10);
  const other = aClient('Other');
  const book = log({
    trips: [aTrip('2026-05-01', km(40), { clientId: acme.id }), aTrip('2026-05-02', km(500))],
    receipts: [
      aReceipt('2026-05-01', 20000, 'fuel', { clientId: acme.id }),
      aReceipt('2026-05-01', 5000, 'tolls', { clientId: acme.id }),
      aReceipt('2026-05-01', 7000, 'fuel', { clientId: other.id }),
    ],
  });
  const range = rangeFor('month', '2026-05-10', india);

  it('values only that client’s entries, at their rate', () => {
    const report = buildReport(book, india, range, 'May 2026', 'today', { clients: [acme, other], client: acme });
    expect(report.trips).toHaveLength(1);
    expect(report.summary.deductibleTotalMinor).toBe(40000 + 5000);
    const html = reportToHtml(report);
    expect(html).toContain('Total to claim');
    expect(html).toContain('Acme &lt;Pvt&gt; Ltd');
    expect(html).toContain('because the rate covers them');
    expect(html).not.toContain('Vehicle costs');
  });

  it('claims fuel as an expense when the client pays no rate', () => {
    const report = buildReport(book, india, range, 'May 2026', 'today', { clients: [acme, other], client: other });
    expect(report.summary.deductibleTotalMinor).toBe(7000);
  });
});
