import { DEFAULT_REMINDERS, summariseReminders, todayIso } from '@/domain';
import { applyReminders } from '@/services/reminders';
import { useDataStore } from '@/store/dataStore';
import { useRemindersStore } from '@/store/remindersStore';
import { aLoan, aRepayment } from '@/testing/builders';

const mockStored: Record<string, unknown> = {};
jest.mock('@/db/kvRepo', () => ({
  kvGet: async (key: string) => mockStored[key] ?? null,
  kvSet: async (key: string, value: unknown) => {
    mockStored[key] = value;
  },
}));
jest.mock('@/db/tables', () => ({}));
jest.mock('@/services/images', () => ({}));
jest.mock('@/services/reminders', () => ({ applyReminders: jest.fn(async () => undefined) }));

const apply = jest.mocked(applyReminders);

describe('reminders after a restart', () => {
  beforeEach(() => apply.mockReset());

  it('schedules them again when they are on', async () => {
    mockStored.reminders = { ...DEFAULT_REMINDERS, enabled: true, hour: 19 };
    await useRemindersStore.getState().load();
    await useRemindersStore.getState().rearm();
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ enabled: true, hour: 19 }), []);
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

describe('notifications on repayment days', () => {
  const today = todayIso();
  const loan = aLoan('Ravi', 500000, { dueDate: today });
  beforeEach(() => apply.mockReset());

  it('are set at a start with only those switched on, and drop what is paid back', async () => {
    mockStored.reminders = { repayments: true };
    await useRemindersStore.getState().load();
    useDataStore.setState({ loans: [loan], loanPayments: [] });
    await useRemindersStore.getState().rearm();
    expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false, repayments: true }), [expect.objectContaining({ date: today })]);
    useDataStore.setState({ loanPayments: [aRepayment(loan.id, 500000)] });
    await useRemindersStore.getState().rearm();
    expect(apply).toHaveBeenLastCalledWith(expect.anything(), []);
  });

  it('are not set for someone who only wants trip reminders', async () => {
    mockStored.reminders = { enabled: true };
    await useRemindersStore.getState().load();
    useDataStore.setState({ loans: [loan], loanPayments: [] });
    await useRemindersStore.getState().rearm();
    expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({ repayments: false }), []);
  });

  it('are named in the settings', () => {
    expect(summariseReminders(DEFAULT_REMINDERS, false)).toBe('Off');
    expect(summariseReminders({ ...DEFAULT_REMINDERS, repayments: true }, false)).toBe('Repayment days');
    expect(summariseReminders({ ...DEFAULT_REMINDERS, enabled: true, repayments: true }, false)).toBe('Weekdays at 18:30, and repayment days');
  });
});
