import { todayIso } from '@/domain/dates';
import { useEntitlementsStore } from '@/store/entitlementsStore';

import {
  ADS_FOR_EXPORT_PASS,
  canExport,
  consumeExport,
  consumeScans,
  grantBonusScans,
  grantExportCredit,
  grantExportPass,
  scansRemaining,
  shouldShowInterstitial,
  type InterstitialTrigger,
} from './gating';
import { showInterstitialIfLoaded, showRewarded } from './sdk';
import { useAdsStore } from './store';

/**
 * The app's monetisation flows: what each rewarded ad unlocks and when an interstitial
 * may appear. Rules live in `gating.ts`; this file wires them to the SDK and storage.
 */

export type UnlockOutcome =
  /** The reward was earned by watching. */
  | 'unlocked'
  /** No ad could be shown, so the feature was unlocked anyway (offline-first: never dead-end). */
  | 'unlocked-no-ad'
  /** The user closed the ad early. Nothing was granted. */
  | 'dismissed';

export function isExportUnlocked(): boolean {
  return canExport(useEntitlementsStore.getState().entitlements, Date.now());
}

/** One rewarded ad for one export. */
export async function unlockSingleExport(): Promise<UnlockOutcome> {
  const result = await showRewarded();
  if (result === 'dismissed') return 'dismissed';
  await useEntitlementsStore.getState().apply(grantExportCredit);
  return result === 'earned' ? 'unlocked' : 'unlocked-no-ad';
}

/**
 * Two rewarded ads for 24 hours of unlimited exports. If the user stops after the first
 * ad they keep a single-export credit for it, so a watched ad is never wasted.
 */
export async function unlockExportPass(onProgress?: (watched: number, total: number) => void): Promise<UnlockOutcome> {
  const { apply } = useEntitlementsStore.getState();
  let sawRealAd = false;
  for (let watched = 0; watched < ADS_FOR_EXPORT_PASS; watched++) {
    const result = await showRewarded();
    if (result === 'dismissed') {
      if (sawRealAd) await apply(grantExportCredit);
      return 'dismissed';
    }
    if (result === 'unavailable') {
      // Ads ran out part-way (or were never available): credit one export rather than a full pass.
      await apply(grantExportCredit);
      return 'unlocked-no-ad';
    }
    sawRealAd = true;
    onProgress?.(watched + 1, ADS_FOR_EXPORT_PASS);
  }
  await apply((current) => grantExportPass(current, Date.now()));
  return 'unlocked';
}

/** Call once per completed export. A no-op while a 24-hour pass is active. */
export async function spendExport(): Promise<void> {
  await useEntitlementsStore.getState().apply((current) => consumeExport(current, Date.now()));
}

export function scansLeftToday(): number {
  return scansRemaining(useEntitlementsStore.getState().entitlements, todayIso());
}

export async function spendScans(count: number): Promise<void> {
  if (count <= 0) return;
  await useEntitlementsStore.getState().apply((current) => consumeScans(current, todayIso(), count));
}

/** One rewarded ad for a batch of extra OCR scans today. */
export async function unlockMoreScans(): Promise<UnlockOutcome> {
  const result = await showRewarded();
  if (result === 'dismissed') return 'dismissed';
  await useEntitlementsStore.getState().apply((current) => grantBonusScans(current, todayIso()));
  return result === 'earned' ? 'unlocked' : 'unlocked-no-ad';
}

/**
 * Reports a natural pause (a saved log, a finished export) and shows an interstitial if
 * the frequency cap allows it and one is already loaded. Awaitable, but callers should
 * not block navigation on it.
 */
export async function maybeShowInterstitial(trigger: InterstitialTrigger): Promise<void> {
  const { session, setSession, ready } = useAdsStore.getState();
  const next = trigger === 'log_saved' ? { ...session, savedLogs: session.savedLogs + 1 } : session;
  setSession(next);
  if (!ready || !shouldShowInterstitial(next, trigger, Date.now())) return;
  const shown = await showInterstitialIfLoaded();
  if (shown) {
    const latest = useAdsStore.getState().session;
    setSession({ ...latest, interstitialsShown: latest.interstitialsShown + 1 });
  }
}
