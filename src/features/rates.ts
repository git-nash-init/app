import { formatDate, formatRate, periodFor, REGIONS, scheduleForVehicle, type IsoDate, type Settings, type Vehicle, type VehicleKind } from '@/domain';

const PLURAL: Record<VehicleKind, string> = { car: 'cars', motorbike: 'motorbikes and scooters', van: 'vans', bicycle: 'bicycles' };

/** Why a trip in this vehicle earns nothing yet, or null when a rate is set. */
export function missingRate(settings: Settings, vehicle: Vehicle | null = null): string | null {
  if (settings.rateMode === 'actual') return null;
  const { covered, schedule } = scheduleForVehicle(settings, vehicle);
  const unit = settings.distanceUnit === 'mi' ? 'mile' : 'kilometre';
  if (!covered && vehicle) {
    return `The ${REGIONS[settings.region].authority} rate does not cover ${PLURAL[vehicle.kind]}. Set your own rate for this vehicle in Settings, Vehicles.`;
  }
  if (schedule.periods[0].tiers[0].rate === 0 && settings.rateMode === 'custom') return `Set your rate per ${unit} in Settings to see a deduction.`;
  return null;
}

/** "$0.76/mi" or "£0.55/mi for the first 10,000 mi, then £0.25/mi" for the rate in force on `date`. */
export function describeRate(settings: Settings, date: IsoDate, vehicle: Vehicle | null = null): string {
  const { schedule } = scheduleForVehicle(settings, vehicle);
  const { tiers } = periodFor(schedule, date);
  const unit = schedule.unit;
  const first = formatRate(tiers[0].rate, settings.currency, unit);
  if (tiers.length === 1 || tiers[0].upTo === null) return first;
  const limit = tiers[0].upTo.toLocaleString('en-US');
  return `${first} for the first ${limit} ${unit}, then ${formatRate(tiers[1].rate, settings.currency, unit)}`;
}

/** Names the source of the rate: "IRS standard mileage rate, from 1 Jul 2026" or "Your own rate". */
export function describeRateSource(settings: Settings, date: IsoDate): string {
  const preset = REGIONS[settings.region];
  if (settings.rateMode !== 'regional' || !preset.schedule) return 'Your own rate';
  const period = periodFor(preset.schedule, date);
  return `${preset.rateName}, from ${formatDate(period.from)}`;
}
