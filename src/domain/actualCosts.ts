import { inRange, type DateRange } from './dates';
import { taxYearOf, taxYearRange, type TaxYearStart } from './regions';
import {
  VEHICLE_COSTS,
  type CurrencyCode,
  type IsoDate,
  type LogBook,
  type OdometerReading,
  type Receipt,
  type Trip,
  type Vehicle,
  type VehicleKind,
} from './types';

/** How much of one vehicle's driving in one tax year was for work. */
export interface WorkShare {
  workM: number;
  totalM: number;
  /** 0 to 1. */
  share: number;
  /** odometer: total from two readings. logged: work plus personal trips. none: nothing to go on yet. */
  source: 'odometer' | 'logged' | 'none';
  /** More work distance was logged than the odometer moved, so something was typed wrong. */
  overLogged: boolean;
}

const NOTHING: WorkShare = { workM: 0, totalM: 0, share: 0, source: 'none', overLogged: false };

type SharedTrip = Pick<Trip, 'date' | 'purpose' | 'distanceM'>;

/**
 * With two readings in the tax year, the work trips between them are compared with what the
 * odometer moved. The readings need not span the whole year: the stretch they cover stands
 * for the rest. Without them, personal trips have to have been logged as well for the share
 * to be right, and the caller should say so.
 */
export function workShare(trips: readonly SharedTrip[], readings: readonly OdometerReading[], year: DateRange): WorkShare {
  const inYear = readings
    .filter((reading) => inRange(reading.date, year))
    .sort((a, b) => (a.date === b.date ? a.readingM - b.readingM : a.date < b.date ? -1 : 1));
  const first = inYear[0];
  const last = inYear[inYear.length - 1];
  // Two readings on one day say nothing about the driving in between.
  const moved = first && last && first.date < last.date ? last.readingM - first.readingM : 0;

  let workM = 0;
  let personalM = 0;
  for (const trip of trips) {
    const counts = moved > 0 ? trip.date >= first.date && trip.date <= last.date : inRange(trip.date, year);
    if (!counts) continue;
    if (trip.purpose === 'business') workM += trip.distanceM;
    else personalM += trip.distanceM;
  }

  const totalM = moved > 0 ? moved : workM + personalM;
  if (totalM <= 0) return NOTHING;
  return {
    workM,
    totalM,
    share: Math.min(1, workM / totalM),
    source: moved > 0 ? 'odometer' : 'logged',
    overLogged: workM > totalM,
  };
}

/** The vehicle an entry belongs to: its own, or the default one when it was saved without. Zero when there are none. */
export function vehicleKeyOf(vehicleId: number | null, vehicles: readonly Vehicle[]): number {
  if (vehicleId !== null && vehicles.some((vehicle) => vehicle.id === vehicleId)) return vehicleId;
  return (vehicles.find((vehicle) => vehicle.isDefault) ?? vehicles[0])?.id ?? 0;
}

/** Looks up the work share for a vehicle on a date, working each vehicle and tax year out once. */
export function workShares(log: LogBook, start: TaxYearStart): (vehicleId: number | null, date: IsoDate) => WorkShare {
  const known = new Map<string, WorkShare>();
  return (vehicleId, date) => {
    const vehicle = vehicleKeyOf(vehicleId, log.vehicles);
    const taxYear = taxYearOf(date, start);
    const key = `${vehicle}:${taxYear}`;
    let share = known.get(key);
    if (!share) {
      share = workShare(
        log.trips.filter((trip) => vehicleKeyOf(trip.vehicleId, log.vehicles) === vehicle),
        log.readings.filter((reading) => reading.vehicleId === vehicle),
        taxYearRange(taxYear, start)
      );
      known.set(key, share);
    }
    return share;
  };
}

export function isVehicleCost(receipt: Pick<Receipt, 'category'>): boolean {
  return VEHICLE_COSTS.includes(receipt.category);
}

export interface VehicleCosts extends WorkShare {
  /** Null when no vehicle has been added. */
  vehicle: Vehicle | null;
  fuelMinor: number;
  upkeepMinor: number;
  deductibleMinor: number;
}

/** One line per vehicle with driving or costs in the tax year containing `date`: what the deduction is made of. */
export function vehicleCostsFor(
  log: LogBook,
  start: TaxYearStart,
  date: IsoDate,
  currency: CurrencyCode,
  /** Which receipts to add up. The share is always the whole tax year's. */
  costs: DateRange = taxYearRange(taxYearOf(date, start), start)
): VehicleCosts[] {
  const shareOf = workShares(log, start);
  const groups: (Vehicle | null)[] = log.vehicles.length > 0 ? [...log.vehicles] : [null];
  return groups
    .map((vehicle) => {
      const id = vehicle?.id ?? 0;
      const share = shareOf(vehicle?.id ?? null, date);
      const result: VehicleCosts = { ...share, vehicle, fuelMinor: 0, upkeepMinor: 0, deductibleMinor: 0 };
      for (const receipt of log.receipts) {
        if (!isVehicleCost(receipt) || receipt.currency !== currency || !inRange(receipt.date, costs)) continue;
        if (vehicleKeyOf(receipt.vehicleId, log.vehicles) !== id) continue;
        if (receipt.category === 'fuel') result.fuelMinor += receipt.amountMinor;
        else result.upkeepMinor += receipt.amountMinor;
        result.deductibleMinor += Math.round(receipt.amountMinor * share.share);
      }
      return result;
    })
    .filter((row) => log.vehicles.length === 0 || row.totalM > 0 || row.fuelMinor + row.upkeepMinor > 0 || row.vehicle?.isDefault);
}

export const VEHICLE_LABEL: Record<VehicleKind, string> = {
  car: 'Car',
  motorbike: 'Motorbike or scooter',
  van: 'Van or pickup',
  bicycle: 'Bicycle',
};

/** What is still missing, or worth checking, before the vehicle deduction can be relied on. Null when nothing is. */
export function costsAdvice(costs: readonly VehicleCosts[]): string | null {
  if (costs.some((row) => row.overLogged)) {
    return 'More work distance is logged than the odometer moved. Check the readings and the trips between them.';
  }
  const spent = costs.reduce((sum, row) => sum + row.fuelMinor + row.upkeepMinor, 0);
  if (spent === 0) return 'Add your fuel and vehicle upkeep receipts to see a deduction.';
  const spending = costs.filter((row) => row.fuelMinor + row.upkeepMinor > 0);
  if (spending.some((row) => row.source === 'none')) return 'Log your trips to work out how much of these costs was for work.';
  if (spending.some((row) => row.source === 'logged')) {
    return 'The work share is based on the trips you logged. Log personal trips too, or add odometer readings, so it is right.';
  }
  return null;
}
