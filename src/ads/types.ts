/** `earned`: watched to the end. `dismissed`: closed early, no reward. `unavailable`: nothing could be shown. */
export type RewardedResult = 'earned' | 'dismissed' | 'unavailable';

export interface AdsStatus {
  /** Consent has been resolved and the SDK initialised; ads may be requested. */
  ready: boolean;
  /** Start-up has an outcome: from here on, no ad comes unless `ready` is true. */
  settled: boolean;
  /** The user is in a region where a "privacy choices" entry point must stay available. */
  privacyOptionsRequired: boolean;
  /** Epoch ms when space kept for a banner was last given back without an ad; null once one has shown. */
  bannerEmptyAt: number | null;
}

/** The real height of a banner, and the window width it was measured at. */
export interface BannerSize {
  width: number;
  height: number;
}
