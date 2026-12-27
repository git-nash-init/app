import { create } from 'zustand';

import { kvGet, kvSet } from '@/db/kvRepo';

import { newSession, type SessionAdState } from './gating';
import type { AdsStatus, BannerSize } from './types';

const BANNER_SIZE_KEY = 'ad_banner_size';

interface AdsState extends AdsStatus {
  session: SessionAdState;
  /** Kept between launches, so the next one reserves exactly the right height. */
  bannerSize: BannerSize | null;
  load: () => Promise<void>;
  rememberBannerSize: (size: BannerSize) => Promise<void>;
  setStatus: (status: Partial<AdsStatus>) => void;
  setSession: (session: SessionAdState) => void;
}

export const useAdsStore = create<AdsState>((set, get) => ({
  ready: false,
  settled: false,
  privacyOptionsRequired: false,
  bannerEmptyAt: null,
  session: newSession(Date.now()),
  bannerSize: null,

  load: async () => {
    const stored = await kvGet<Partial<BannerSize>>(BANNER_SIZE_KEY);
    const valid = (value: unknown): value is number => typeof value === 'number' && value > 0;
    set({ bannerSize: valid(stored?.width) && valid(stored?.height) ? { width: stored.width, height: stored.height } : null });
  },

  rememberBannerSize: async (size) => {
    const known = get().bannerSize;
    if (known?.width === size.width && known.height === size.height) return;
    set({ bannerSize: size });
    await kvSet(BANNER_SIZE_KEY, size);
  },

  setStatus: (status) => set(status),
  setSession: (session) => set({ session }),
}));
