import { DEFAULT_REMINDERS } from '@/domain';
import { applyReminders } from '@/services/reminders';
import { useRemindersStore } from '@/store/remindersStore';

const mockStored: Record<string, unknown> = {};
jest.mock('@/db/kvRepo', () => ({
  kvGet: async (key: string) => mockStored[key] ?? null,
  kvSet: async (key: string, value: unknown) => {
    mockStored[key] = value;
  },
}));
jest.mock('@/services/reminders', () => ({ applyReminders: jest.fn(async () => undefined) }));

const apply = jest.mocked(applyReminders);

describe('reminders after a restart', () => {
  beforeEach(() => apply.mockReset());

  it('schedules them again when they are on', async () => {
    mockStored.reminders = { ...DEFAULT_REMINDERS, enabled: true, hour: 19 };
    await useRemindersStore.getState().load();
    await useRemindersStore.getState().rearm();
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ enabled: true, hour: 19 }));
  });

  it('leaves the phone alone when they are off', async () => {
    mockStored.reminders = { ...DEFAULT_REMINDERS, enabled: false };
    await useRemindersStore.getState().load();
    await useRemindersStore.getState().rearm();
    expect(apply).not.toHaveBeenCalled();
  });

  it('does not say they are on when the phone refuses', async () => {
    mockStored.reminders = { ...DEFAULT_REMINDERS, enabled: false };
    await useRemindersStore.getState().load();
    apply.mockRejectedValueOnce(new Error('refused'));
    await expect(useRemindersStore.getState().save({ ...DEFAULT_REMINDERS, enabled: true })).rejects.toThrow('refused');
    expect(useRemindersStore.getState().reminders.enabled).toBe(false);
  });
});
