import type { Receipt, Trip } from './types';

export type Entry = { kind: 'trip'; key: string; date: string; trip: Trip } | { kind: 'receipt'; key: string; date: string; receipt: Receipt };

const row = (entry: Entry) => (entry.kind === 'trip' ? entry.trip : entry.receipt);

/** Trips and receipts merged into one newest-first timeline; within a day, what was logged last comes first. */
export function mergeEntries(trips: readonly Trip[], receipts: readonly Receipt[]): Entry[] {
  const entries: Entry[] = [
    ...trips.map((trip): Entry => ({ kind: 'trip', key: `t${trip.id}`, date: trip.date, trip })),
    ...receipts.map((receipt): Entry => ({ kind: 'receipt', key: `r${receipt.id}`, date: receipt.date, receipt })),
  ];
  return entries.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const [x, y] = [row(a), row(b)];
    if (x.createdAt !== y.createdAt) return x.createdAt < y.createdAt ? 1 : -1;
    return y.id - x.id;
  });
}
