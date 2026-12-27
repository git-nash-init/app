import { create } from 'zustand';

import { newSession, type SessionAdState } from './gating';
import type { AdsStatus } from './types';

interface AdsState extends AdsStatus {
  session: SessionAdState;
  setStatus: (status: Partial<AdsStatus>) => void;
  setSession: (session: SessionAdState) => void;
}

export const useAdsStore = create<AdsState>((set) => ({
  ready: false,
  settled: false,
  privacyOptionsRequired: false,
  session: newSession(Date.now()),
  setStatus: (status) => set(status),
  setSession: (session) => set({ session }),
}));
