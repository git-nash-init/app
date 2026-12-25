import { create } from 'zustand';

import { kvGet, kvSet } from '@/db/kvRepo';

const KEY = 'onboarding_v1';

interface OnboardingState {
  /** True once the first-run setup has been finished or skipped. */
  done: boolean;
  load: () => Promise<void>;
  complete: () => Promise<void>;
}

/** Remembers that the first-run setup has been seen, so it is shown exactly once. */
export const useOnboardingStore = create<OnboardingState>((set) => ({
  done: false,

  load: async () => {
    const stored = await kvGet<{ done: boolean }>(KEY);
    set({ done: stored?.done === true });
  },

  complete: async () => {
    set({ done: true });
    await kvSet(KEY, { done: true });
  },
}));
