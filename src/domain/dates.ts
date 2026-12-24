import type { IsoDate } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso(now: Date = new Date()): IsoDate {
  return toIsoDate(now);
}

export function isoFromParts(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

/** Strict `YYYY-MM-DD` check that also rejects impossible dates such as 2026-02-30. */
export function isValidIsoDate(value: string): value is IsoDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Parses to a local-midnight Date. Never use `new Date('YYYY-MM-DD')`: that is UTC and shifts the day. */
export function isoToDate(iso: IsoDate): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export interface DateRange {
  /** Inclusive. */
  from: IsoDate;
  /** Exclusive. */
  to: IsoDate;
}

export function inRange(date: IsoDate, range: DateRange): boolean {
  return date >= range.from && date < range.to;
}

export function monthRange(year: number, month: number): DateRange {
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return { from: isoFromParts(year, month, 1), to: isoFromParts(next.y, next.m, 1) };
}

export function monthRangeOf(date: IsoDate): DateRange {
  const [year, month] = date.split('-').map(Number);
  return monthRange(year, month);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function monthName(month: number, style: 'short' | 'long' = 'long'): string {
  return (style === 'long' ? MONTHS_LONG : MONTHS)[month - 1] ?? '';
}

export type DateOrder = 'dmy' | 'mdy';

let dateOrder: DateOrder = 'dmy';

/**
 * Sets how dates are written everywhere, reports included: "3 Mar 2026" (UK and most
 * of the world) or "Mar 3, 2026" (US, Canada). The month is always a word, so either
 * form is unambiguous. Set once from the user's region; see `dateOrderFor`.
 */
export function setDateOrder(order: DateOrder): void {
  dateOrder = order;
}

/** "Tue, 3 Mar 2026" or "Tue, Mar 3, 2026", depending on `setDateOrder`. */
export function formatDate(iso: IsoDate, opts: { weekday?: boolean; year?: boolean } = {}): string {
  const date = isoToDate(iso);
  const month = MONTHS[date.getMonth()];
  const withYear = opts.year !== false;
  const body =
    dateOrder === 'mdy'
      ? `${month} ${date.getDate()}${withYear ? `, ${date.getFullYear()}` : ''}`
      : `${date.getDate()} ${month}${withYear ? ` ${date.getFullYear()}` : ''}`;
  return opts.weekday ? `${WEEKDAYS[date.getDay()]}, ${body}` : body;
}

/** The last day inside a range (ranges store an exclusive end). */
export function lastDayOf(range: DateRange): IsoDate {
  const end = isoToDate(range.to);
  end.setDate(end.getDate() - 1);
  return toIsoDate(end);
}

export function formatMonthYear(iso: IsoDate): string {
  const [year, month] = iso.split('-').map(Number);
  return `${MONTHS_LONG[month - 1]} ${year}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
