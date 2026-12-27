/** `earned`: watched to the end. `dismissed`: closed early, no reward. `unavailable`: nothing could be shown. */
export type RewardedResult = 'earned' | 'dismissed' | 'unavailable';

export interface AdsStatus {
  /** Consent has been resolved and the SDK initialised; ads may be requested. */
  ready: boolean;
  /** The first attempt to get ready is over. Until then an ad may still come. */
  settled: boolean;
  /** The user is in a region where a "privacy choices" entry point must stay available. */
  privacyOptionsRequired: boolean;
}
