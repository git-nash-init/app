import { isVehicleCost, workShares } from './actualCosts';
import { computeTripDeductions, previewDeduction } from './deduction';
import { REGIONS, scheduleForVehicle, type RateSchedule } from './regions';
import type { LogBook, Settings, Trip, Vehicle } from './types';

/** What each entry adds to the deductions, in minor units of the user's currency. */
export interface Worth {
  /** Business trips by id. Empty when actual costs are used, because then the costs count and not the trips. */
  trips: Map<number, number>;
  /** Receipts by id. Receipts in another currency are absent. */
  receipts: Map<number, number>;
}

const vehicleOf = (id: number | null, vehicles: readonly Vehicle[]) => vehicles.find((vehicle) => vehicle.id === id) ?? null;

type PricedTrip = Pick<Trip, 'id' | 'date' | 'purpose' | 'distanceM' | 'vehicleId'>;

/** Pass every trip, not only those of the period shown: rates that drop after a yearly distance need them all. */
export function tripsWorth(trips: readonly PricedTrip[], settings: Settings, vehicles: readonly Vehicle[]): Map<number, number> {
  if (settings.rateMode === 'actual') return new Map();
  const groups = new Map<string, { schedule: RateSchedule; trips: PricedTrip[] }>();
  for (const trip of trips) {
    const { key, schedule } = scheduleForVehicle(settings, vehicleOf(trip.vehicleId, vehicles));
    const group = groups.get(key) ?? { schedule, trips: [] };
    group.trips.push(trip);
    groups.set(key, group);
  }
  const result = new Map<number, number>();
  for (const group of groups.values()) {
    for (const [id, minor] of computeTripDeductions(group.trips, group.schedule)) result.set(id, minor);
  }
  return result;
}

/** Deduction for a trip that is still being typed, given what is already logged. */
export function previewTrip(
  existing: readonly PricedTrip[],
  candidate: Omit<PricedTrip, 'id'>,
  settings: Settings,
  vehicles: readonly Vehicle[]
): number {
  if (settings.rateMode === 'actual') return 0;
  const { key, schedule } = scheduleForVehicle(settings, vehicleOf(candidate.vehicleId, vehicles));
  const sameRate = existing.filter((trip) => scheduleForVehicle(settings, vehicleOf(trip.vehicleId, vehicles)).key === key);
  return previewDeduction(sameRate, candidate, schedule);
}

export function worthOf(log: LogBook, settings: Settings): Worth {
  const shareOf = settings.rateMode === 'actual' ? workShares(log, REGIONS[settings.region].taxYearStart) : null;
  const receipts = new Map<number, number>();
  for (const receipt of log.receipts) {
    if (receipt.currency !== settings.currency) continue;
    // A rate per mile or km already pays for fuel and upkeep, so counting the receipts too would overstate the saving.
    const part = !isVehicleCost(receipt) ? 1 : shareOf ? shareOf(receipt.vehicleId, receipt.date).share : 0;
    receipts.set(receipt.id, Math.round(receipt.amountMinor * part));
  }
  return { trips: tripsWorth(log.trips, settings, log.vehicles), receipts };
}
