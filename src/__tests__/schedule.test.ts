import { DEFAULT_REMINDERS } from '@/domain';
import { applyReminders } from '@/services/reminders';

/** Stands in for the phone's own list of waiting notifications. */
const mockWaiting = new Map<string, { trigger: { type: string; date?: Date } }>();
let mockCount = 0;
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-localization', () => ({ getCalendars: () => [] }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date' },
  setNotificationHandler: () => undefined,
  getAllScheduledNotificationsAsync: async () => [...mockWaiting.keys()].map((identifier) => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => void mockWaiting.delete(id),
  scheduleNotificationAsync: async (request: { identifier?: string; trigger: { type: string; date?: Date } }) => {
    mockWaiting.set(request.identifier ?? `weekly-${mockCount++}`, request);
  },
}));

const notice = (date: string) => ({ date, title: date, body: '' });
const on = { ...DEFAULT_REMINDERS, repayments: true };

describe('the schedule on the phone', () => {
  beforeEach(() => {
    mockWaiting.clear();
    jest.useFakeTimers({ now: new Date(2026, 11, 27, 8, 0) });
  });
  afterEach(() => jest.useRealTimers());

  it('is nine in the morning of each day, and changes with what is owed', async () => {
    await applyReminders(on, [notice('2026-12-27'), notice('2027-01-05')]);
    expect([...mockWaiting.keys()]).toEqual(['due-2026-12-27', 'due-2027-01-05']);
    expect(mockWaiting.get('due-2027-01-05')?.trigger.date).toEqual(new Date(2027, 0, 5, 9, 0));
    await applyReminders(on, [notice('2027-01-05')]);
    expect([...mockWaiting.keys()]).toEqual(['due-2027-01-05']);
    await applyReminders(DEFAULT_REMINDERS, []);
    expect(mockWaiting.size).toBe(0);
  });

  it('keeps one that Android is about to show late, unless it was paid back', async () => {
    await applyReminders(on, [notice('2026-12-27')]);
    jest.setSystemTime(new Date(2026, 11, 27, 9, 5));
    await applyReminders(on, [notice('2026-12-27')]);
    expect([...mockWaiting.keys()]).toEqual(['due-2026-12-27']);
    await applyReminders(on, []);
    expect(mockWaiting.size).toBe(0);
  });

  it('does not set one for a time that has passed', async () => {
    jest.setSystemTime(new Date(2026, 11, 27, 9, 5));
    await applyReminders(on, [notice('2026-12-27')]);
    expect(mockWaiting.size).toBe(0);
  });

  it('leaves the trip reminders in place, once each, after two quick changes', async () => {
    const both = { ...on, enabled: true };
    await Promise.all([applyReminders(both, [notice('2027-01-05')]), applyReminders(both, [notice('2027-01-06')])]);
    expect([...mockWaiting.values()].filter(({ trigger }) => trigger.type === 'weekly')).toHaveLength(5);
    expect([...mockWaiting.keys()].filter((id) => id.startsWith('due-'))).toEqual(['due-2027-01-06']);
  });
});
