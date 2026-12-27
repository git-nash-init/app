export interface Reminders {
  /** The weekly ones, to log trips. */
  enabled: boolean;
  /** On the day money that was lent or borrowed is due. */
  repayments: boolean;
  /** 1 is Sunday, 7 is Saturday, as phones count them. */
  days: number[];
  hour: number;
  minute: number;
}

/** Repayments are announced in the morning, while there is still a day to pay or ask. */
export const REPAYMENT_HOUR = 9;

/** Monday first, the way most calendars outside the US show it; the names make the order clear anyway. */
export const WEEKDAYS: readonly { day: number; short: string; long: string }[] = [
  { day: 2, short: 'Mon', long: 'Monday' },
  { day: 3, short: 'Tue', long: 'Tuesday' },
  { day: 4, short: 'Wed', long: 'Wednesday' },
  { day: 5, short: 'Thu', long: 'Thursday' },
  { day: 6, short: 'Fri', long: 'Friday' },
  { day: 7, short: 'Sat', long: 'Saturday' },
  { day: 1, short: 'Sun', long: 'Sunday' },
];

export const DEFAULT_REMINDERS: Reminders = { enabled: false, repayments: false, days: [2, 3, 4, 5, 6], hour: 18, minute: 30 };

const whole = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

export function sanitiseReminders(stored: Partial<Reminders> | null): Reminders {
  const days = Array.isArray(stored?.days) ? [...new Set(stored.days.filter((day) => whole(day, 1, 7)))] : DEFAULT_REMINDERS.days;
  return {
    enabled: stored?.enabled === true && days.length > 0,
    repayments: stored?.repayments === true,
    days,
    hour: whole(stored?.hour, 0, 23) ? stored.hour : DEFAULT_REMINDERS.hour,
    minute: whole(stored?.minute, 0, 59) ? stored.minute : DEFAULT_REMINDERS.minute,
  };
}

/** "18:30" or "6:30 pm" */
export function formatTime(hour: number, minute: number, hours12: boolean): string {
  const minutes = String(minute).padStart(2, '0');
  if (!hours12) return `${String(hour).padStart(2, '0')}:${minutes}`;
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minutes} ${hour < 12 ? 'am' : 'pm'}`;
}

/** "Every day at 18:30", "Weekdays at 18:30", "Mon and Thu at 18:30", or "Off". */
export function describeReminders(reminders: Reminders, hours12: boolean): string {
  if (!reminders.enabled) return 'Off';
  const names = WEEKDAYS.filter(({ day }) => reminders.days.includes(day)).map(({ short }) => short);
  const weekdays = names.length === 5 && !names.includes('Sat') && !names.includes('Sun');
  const when =
    names.length === 7 ? 'Every day' : weekdays ? 'Weekdays' : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `${when} at ${formatTime(reminders.hour, reminders.minute, hours12)}`;
}

/** Both kinds in one line, for the list of settings. */
export function summariseReminders(reminders: Reminders, hours12: boolean): string {
  if (!reminders.repayments) return describeReminders(reminders, hours12);
  return reminders.enabled ? `${describeReminders(reminders, hours12)}, and repayment days` : 'Repayment days';
}
