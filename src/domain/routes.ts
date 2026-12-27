import type { IsoDate, Place, SavedTrip, Trip, TripPurpose } from './types';

type Ends = Pick<Trip, 'startLabel' | 'endLabel'>;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Names to offer under From and To: first the places driven to or from the other end, then the
 * saved ones, then the most used in the log. Nothing already typed in full, and not the other end.
 */
export function suggestPlaces(trips: readonly Ends[], places: readonly Pick<Place, 'name'>[], typed: string, otherEnd: string, limit = 4): string[] {
  const uses = new Map<string, { name: string; count: number; paired: number }>();
  for (const trip of trips) {
    const paired = otherEnd.trim() !== '' && (same(trip.startLabel, otherEnd) || same(trip.endLabel, otherEnd)) ? 1 : 0;
    for (const label of [trip.startLabel, trip.endLabel]) {
      const key = label.trim().toLowerCase();
      if (!key) continue;
      const entry = uses.get(key);
      // Trips come newest first, so the spelling used last wins.
      if (entry) {
        entry.count++;
        entry.paired += paired;
      } else uses.set(key, { name: label.trim(), count: 1, paired });
    }
  }
  const saved = places.map((place) => place.name);
  const used = [...uses.values()].sort((a, b) => b.count - a.count);
  const paired = used.filter((entry) => entry.paired > 0).sort((a, b) => b.paired - a.paired);
  const names: string[] = [];
  for (const name of [...paired.map((entry) => entry.name), ...saved, ...used.map((entry) => entry.name)]) {
    if (!names.some((known) => same(known, name))) names.push(name);
  }
  const wanted = typed.trim().toLowerCase();
  return names
    .filter((name) => !same(name, typed) && !same(name, otherEnd) && name.toLowerCase().includes(wanted))
    .slice(0, limit);
}

/** How far this route was the last time, in either direction. Trips come newest first. */
export function lastDistance(trips: readonly (Ends & Pick<Trip, 'distanceM'>)[], from: string, to: string): number | null {
  if (!from.trim() || !to.trim()) return null;
  const match = trips.find(
    (trip) => (same(trip.startLabel, from) && same(trip.endLabel, to)) || (same(trip.startLabel, to) && same(trip.endLabel, from))
  );
  return match?.distanceM ?? null;
}

/** Whether a trip is already among the regular ones. Distances within 100 m are the same trip. */
export function isRegular(saved: readonly SavedTrip[], trip: Ends & { purpose: TripPurpose; distanceM: number }): boolean {
  return saved.some(
    (entry) =>
      same(entry.startLabel, trip.startLabel) &&
      same(entry.endLabel, trip.endLabel) &&
      entry.purpose === trip.purpose &&
      Math.abs(entry.distanceM - trip.distanceM) < 100
  );
}

/** Regular trips with the most recently driven first. */
export function byLastUse(saved: readonly SavedTrip[], trips: readonly Trip[]): SavedTrip[] {
  const lastUse = (entry: SavedTrip): IsoDate => trips.find((trip) => isRegular([entry], trip))?.date ?? '';
  return saved
    .map((entry) => ({ entry, used: lastUse(entry) }))
    .sort((a, b) => (a.used === b.used ? b.entry.id - a.entry.id : a.used < b.used ? 1 : -1))
    .map(({ entry }) => entry);
}
