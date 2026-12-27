import { mergeEntries } from '@/domain';
import { aReceipt, aTrip } from '@/testing/builders';

const DAY = '2026-12-27';
const at = (minute: number) => ({ createdAt: `2026-12-27T10:${String(minute).padStart(2, '0')}:00.000Z` });

describe('the timeline', () => {
  it('keeps the newest on top past the tenth entry of a day', () => {
    const trips = Array.from({ length: 12 }, (_, index) => aTrip(DAY, 1000, { ...at(index), id: index + 1 }));
    expect(mergeEntries(trips, []).map(({ key }) => key)).toEqual(['t12', 't11', 't10', 't9', 't8', 't7', 't6', 't5', 't4', 't3', 't2', 't1']);
    // Entries saved in the same moment, as a restored backup can hold, go by their number.
    const together = trips.map((trip) => ({ ...trip, ...at(0) }));
    expect(mergeEntries(together, []).slice(0, 4).map(({ key }) => key)).toEqual(['t12', 't11', 't10', 't9']);
  });

  it('mixes trips and receipts of a day by when they were logged, and days by their date', () => {
    const list = mergeEntries(
      [aTrip(DAY, 1000, { ...at(1), id: 20 }), aTrip(DAY, 1000, { ...at(3), id: 21 }), aTrip('2026-12-26', 1000, { ...at(9), id: 22 })],
      [aReceipt(DAY, 500, 'fuel', { ...at(2), id: 1 }), aReceipt('2026-12-28', 500, 'fuel', { ...at(0), id: 2 })]
    );
    expect(list.map(({ key }) => key)).toEqual(['r2', 't21', 'r1', 't20', 't22']);
  });
});
