import { create } from 'zustand';

import { kvGet, kvSet } from '@/db/kvRepo';
import { DEFAULT_REMINDERS, dueNotices, loanStates, sanitiseReminders, todayIso, type Reminders } from '@/domain';
import { applyReminders } from '@/services/reminders';
import { useDataStore } from '@/store/dataStore';

const KEY = 'reminders';

interface RemindersState {
  reminders: Reminders;
  load: () => Promise<void>;
  /** Schedules first, so the setting never claims reminders that the phone refused. */
  save: (next: Reminders) => Promise<void>;
  /**
   * Sets everything again. At every start, because Android forgets the schedule when the app
   * is force-stopped, and whenever what is owed changes.
   */
  rearm: () => Promise<void>;
}

function apply(reminders: Reminders): Promise<void> {
  const { loans, loanPayments } = useDataStore.getState();
  const today = todayIso();
  return applyReminders(reminders, reminders.repayments ? dueNotices(loanStates(loans, loanPayments, today), today) : []);
}

export const useRemindersStore = create<RemindersState>((set, get) => ({
  reminders: DEFAULT_REMINDERS,
  load: async () => set({ reminders: sanitiseReminders(await kvGet<Partial<Reminders>>(KEY)) }),
  save: async (next) => {
    const reminders = sanitiseReminders(next);
    await apply(reminders);
    await kvSet(KEY, reminders);
    set({ reminders });
  },
  rearm: async () => {
    const { reminders } = get();
    if (reminders.enabled || reminders.repayments) await apply(reminders);
  },
}));
