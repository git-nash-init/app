import { create } from 'zustand';

import { kvGet, kvSet } from '@/db/kvRepo';
import { DEFAULT_REMINDERS, sanitiseReminders, type Reminders } from '@/domain';
import { applyReminders } from '@/services/reminders';

const KEY = 'reminders';

interface RemindersState {
  reminders: Reminders;
  load: () => Promise<void>;
  /** Schedules first, so the setting never claims reminders that the phone refused. */
  save: (next: Reminders) => Promise<void>;
}

export const useRemindersStore = create<RemindersState>((set) => ({
  reminders: DEFAULT_REMINDERS,
  load: async () => set({ reminders: sanitiseReminders(await kvGet<Partial<Reminders>>(KEY)) }),
  save: async (next) => {
    const reminders = sanitiseReminders(next);
    await applyReminders(reminders);
    await kvSet(KEY, reminders);
    set({ reminders });
  },
}));
