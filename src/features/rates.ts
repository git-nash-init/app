import {
  effectiveSchedule,
  formatDate,
  formatRate,
  periodFor,
  REGIONS,
  type IsoDate,
  type Settings,
} from '@/domain';

/** "$0.76/mi" or "£0.55/mi for the first 10,000 mi, then £0.25/mi" for the rate in force on `date`. */
export function describeRate(settings: Settings, date: IsoDate): string {
  const schedule = effectiveSchedule(settings);
  const { tiers } = periodFor(schedule, date);
  const unit = schedule.unit;
  const first = formatRate(tiers[0].rate, settings.currency, unit);
  if (tiers.length === 1 || tiers[0].upTo === null) return first;
  const limit = tiers[0].upTo.toLocaleString('en-US');
  return `${first} for the first ${limit} ${unit}, then ${formatRate(tiers[1].rate, settings.currency, unit)}`;
}

/** Names the source of the rate: "IRS standard mileage rate, from 1 Jul 2026" or "Custom rate". */
export function describeRateSource(settings: Settings, date: IsoDate): string {
  const preset = REGIONS[settings.region];
  if (settings.rateMode !== 'regional' || !preset.schedule) return 'Custom rate';
  const period = periodFor(preset.schedule, date);
  return `${preset.rateName}, from ${formatDate(period.from)}`;
}
