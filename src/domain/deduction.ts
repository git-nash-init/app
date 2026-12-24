import { periodFor, taxYearOf, type RateSchedule } from './regions';
import type { Trip } from './types';
import { metresToUnit } from './units';

type DeductibleTrip = Pick<Trip, 'id' | 'date' | 'purpose' | 'distanceM'>;

/**
 * Deduction per business trip, in minor units.
 *
 * Tiered rates (HMRC's 10,000 miles, CRA's 5,000 km) depend on the distance already
 * driven in the same tax year, so trips are walked in date order and each one is split
 * across the tiers it straddles. Pass every trip of the tax years involved — not only
 * the period being displayed — or the running total will start too low.
 */
export function computeTripDeductions(trips: readonly DeductibleTrip[], schedule: RateSchedule): Map<number, number> {
  const business = trips
    .filter((trip) => trip.purpose === 'business' && trip.distanceM > 0)
    .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));

  const drivenByTaxYear = new Map<number, number>();
  const result = new Map<number, number>();

  for (const trip of business) {
    const taxYear = taxYearOf(trip.date, schedule.taxYearStart);
    const already = drivenByTaxYear.get(taxYear) ?? 0;
    const distance = metresToUnit(trip.distanceM, schedule.unit);
    const { tiers } = periodFor(schedule, trip.date);

    let position = already;
    let remaining = distance;
    let amount = 0;
    for (const tier of tiers) {
      if (remaining <= 0) break;
      const capacity = tier.upTo === null ? Infinity : Math.max(0, tier.upTo - position);
      const portion = Math.min(remaining, capacity);
      amount += portion * tier.rate;
      position += portion;
      remaining -= portion;
    }

    drivenByTaxYear.set(taxYear, already + distance);
    result.set(trip.id, Math.round(amount * 100));
  }
  return result;
}

/** Deduction for a hypothetical trip added today, given what is already logged. Used for the live form preview. */
export function previewDeduction(
  existing: readonly DeductibleTrip[],
  candidate: Omit<DeductibleTrip, 'id'>,
  schedule: RateSchedule
): number {
  if (candidate.purpose !== 'business' || candidate.distanceM <= 0) return 0;
  const taxYear = taxYearOf(candidate.date, schedule.taxYearStart);
  const sameYear = existing.filter((trip) => taxYearOf(trip.date, schedule.taxYearStart) === taxYear);
  const probe: DeductibleTrip = { ...candidate, id: Number.MAX_SAFE_INTEGER };
  return computeTripDeductions([...sameYear, probe], schedule).get(probe.id) ?? 0;
}
