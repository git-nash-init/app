import { useAdsStore } from './store';
import type { RewardedResult } from './types';

/**
 * Web has no Google Mobile Ads SDK. The browser build exists only as a development
 * preview, so every ad entry point is a no-op and gated features unlock without an ad.
 */

export function initAds(): Promise<void> {
  // Never `ready`: no ad will come.
  useAdsStore.getState().setStatus({ settled: true });
  return Promise.resolve();
}

export function showPrivacyOptions(): Promise<void> {
  return Promise.resolve();
}

export function showRewarded(): Promise<RewardedResult> {
  return Promise.resolve('unavailable');
}

export function showInterstitialIfLoaded(): Promise<boolean> {
  return Promise.resolve(false);
}

/** No ad can come here, so no space is reserved for one either. */
export function AdBanner() {
  return null;
}
