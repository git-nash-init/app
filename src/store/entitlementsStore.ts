import { create } from 'zustand';

import * as gating from '@/ads/gating';
import { kvGet, kvSet } from '@/db/kvRepo';
import { todayIso } from '@/domain/dates';

const KEY = 'ad_entitlements';

interface EntitlementsState {
  entitlements: gating.Entitlements;
  load: () => Promise<void>;
  /** Applies a pure transition from `ads/gating` and persists the result. */
  apply: (transition: (current: gating.Entitlements) => gating.Entitlements) => Promise<void>;
}

export const useEntitlementsStore = create<EntitlementsState>((set, get) => ({
  entitlements: gating.initialEntitlements(todayIso()),

  load: async () => {
    const stored = await kvGet<Partial<gating.Entitlements>>(KEY);
    const base = gating.initialEntitlements(todayIso());
    const num = (value: unknown, fallback: number) => (typeof value === 'number' && value >= 0 ? value : fallback);
    set({
      entitlements: stored
        ? {
            exportCredits: num(stored.exportCredits, 0),
            exportPassUntil: num(stored.exportPassUntil, 0),
            scanDay: typeof stored.scanDay === 'string' ? stored.scanDay : base.scanDay,
            scansUsed: num(stored.scansUsed, 0),
            bonusScans: num(stored.bonusScans, 0),
          }
        : base,
    });
  },

  apply: async (transition) => {
    const next = transition(get().entitlements);
    set({ entitlements: next });
    await kvSet(KEY, next);
  },
}));
