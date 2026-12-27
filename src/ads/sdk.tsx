import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Dimensions, Platform, StyleSheet, View } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
  type AdsConsentInfo,
} from 'react-native-google-mobile-ads';

import { adUnitIds } from './config';
import { BANNER_WAIT_MS, bannerHeight, mayReserveBanner } from './gating';
import { useAdsStore } from './store';
import type { RewardedResult } from './types';

/**
 * Thin wrapper around the Google Mobile Ads SDK. `sdk.web.tsx` provides the same
 * exports as no-ops, so nothing else in the app imports the SDK directly.
 */

let initialising: Promise<void> | null = null;

/**
 * Consent first, ads second. Shows the UMP form when Google requires one for the user's
 * region (EEA, UK, Switzerland, some US states) and initialises the ads SDK only if
 * consent allows requests. Safe to call repeatedly; a failed attempt (e.g. offline on
 * first launch) is retried on the next call.
 */
export function initAds(): Promise<void> {
  if (useAdsStore.getState().ready) return Promise.resolve();
  initialising ??= run().finally(() => {
    initialising = null;
    useAdsStore.getState().setStatus({ settled: true });
  });
  return initialising;
}

async function run(): Promise<void> {
  let info: AdsConsentInfo | null = null;
  try {
    info = await AdsConsent.gatherConsent();
  } catch {
    // Offline or UMP unreachable: fall back to whatever was decided in an earlier session.
    info = await AdsConsent.getConsentInfo().catch(() => null);
  }

  useAdsStore.getState().setStatus({
    privacyOptionsRequired:
      info?.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  });
  if (!info?.canRequestAds) return;

  try {
    await mobileAds().initialize();
  } catch {
    return;
  }
  useAdsStore.getState().setStatus({ ready: true });
  interstitialSlot.preload();
  rewardedSlot.preload();
}

/** Re-opens Google's privacy options form. Only meaningful when `privacyOptionsRequired` is true. */
export async function showPrivacyOptions(): Promise<void> {
  const info = await AdsConsent.showPrivacyOptionsForm();
  useAdsStore.getState().setStatus({
    privacyOptionsRequired:
      info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  });
}

type FullScreenAd = InterstitialAd | RewardedAd;

/** Holds at most one preloaded full-screen ad and replaces it after each show. */
class Slot<T extends FullScreenAd> {
  private ad: T | null = null;
  private state: 'idle' | 'loading' | 'loaded' = 'idle';
  private waiters: ((ad: T | null) => void)[] = [];

  constructor(
    private readonly create: () => T,
    /** Subscribes to the ad's load outcome. Passed in because each ad class types its events differently. */
    private readonly onLoadOutcome: (ad: T, report: (loaded: boolean) => void) => void
  ) {}

  preload(): void {
    if (this.state !== 'idle' || !useAdsStore.getState().ready) return;
    const ad = this.create();
    this.ad = ad;
    this.state = 'loading';
    this.onLoadOutcome(ad, (loaded) => {
      if (this.ad !== ad || this.state !== 'loading') return;
      if (loaded) {
        this.state = 'loaded';
        this.flush(ad);
      } else {
        this.reset();
        this.flush(null);
      }
    });
    ad.load();
  }

  /** The loaded ad right now, or null. Never waits — used for interstitials. */
  takeIfLoaded(): T | null {
    if (this.state !== 'loaded' || !this.ad) return null;
    const ad = this.ad;
    this.ad = null;
    this.state = 'idle';
    return ad;
  }

  /** Waits up to `timeoutMs` for a load — used for rewarded ads the user asked to watch. */
  take(timeoutMs: number): Promise<T | null> {
    const ready = this.takeIfLoaded();
    if (ready) return Promise.resolve(ready);
    this.preload();
    if (this.state !== 'loading') return Promise.resolve(null);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((waiter) => waiter !== onLoad);
        resolve(null);
      }, timeoutMs);
      const onLoad = (ad: T | null) => {
        clearTimeout(timer);
        resolve(ad ? this.takeIfLoaded() : null);
      };
      this.waiters.push(onLoad);
    });
  }

  private reset(): void {
    this.ad?.removeAllListeners();
    this.ad = null;
    this.state = 'idle';
  }

  private flush(ad: T | null): void {
    const waiters = this.waiters;
    this.waiters = [];
    waiters.forEach((waiter) => waiter(ad));
  }
}

const interstitialSlot = new Slot(
  () => InterstitialAd.createForAdRequest(adUnitIds.interstitial),
  (ad, report) => {
    ad.addAdEventsListener(({ type }) => {
      if (type === AdEventType.LOADED) report(true);
      else if (type === AdEventType.ERROR) report(false);
    });
  }
);
const rewardedSlot = new Slot(
  () => RewardedAd.createForAdRequest(adUnitIds.rewarded),
  (ad, report) => {
    ad.addAdEventsListener(({ type }) => {
      if (type === RewardedAdEventType.LOADED) report(true);
      else if (type === AdEventType.ERROR) report(false);
    });
  }
);

const REWARDED_LOAD_TIMEOUT_MS = 8000;

/**
 * Shows a rewarded ad the user chose to watch. Resolves when the ad closes.
 * `unavailable` (not ready, no fill, offline, load timeout) is deliberately distinct
 * from `dismissed` so callers can unlock the feature anyway instead of dead-ending.
 */
export async function showRewarded(): Promise<RewardedResult> {
  if (!useAdsStore.getState().ready) return 'unavailable';
  const ad = await rewardedSlot.take(REWARDED_LOAD_TIMEOUT_MS);
  if (!ad) return 'unavailable';

  return new Promise<RewardedResult>((resolve) => {
    let earned = false;
    let settled = false;
    const finish = (result: RewardedResult) => {
      if (settled) return;
      settled = true;
      ad.removeAllListeners();
      rewardedSlot.preload();
      resolve(result);
    };
    ad.addAdEventsListener(({ type }) => {
      if (type === RewardedAdEventType.EARNED_REWARD) earned = true;
      else if (type === AdEventType.CLOSED) finish(earned ? 'earned' : 'dismissed');
      else if (type === AdEventType.ERROR) finish(earned ? 'earned' : 'unavailable');
    });
    ad.show().catch(() => finish(earned ? 'earned' : 'unavailable'));
  });
}

/**
 * Shows the preloaded interstitial if there is one. Never waits for a load, so it can
 * only appear at the natural pause it was requested for. Resolves true if an ad was shown.
 */
export function showInterstitialIfLoaded(): Promise<boolean> {
  const ad = interstitialSlot.takeIfLoaded();
  if (!ad) {
    interstitialSlot.preload();
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      ad.removeAllListeners();
      interstitialSlot.preload();
      resolve(shown);
    };
    ad.addAdEventsListener(({ type }) => {
      if (type === AdEventType.CLOSED) finish(true);
      else if (type === AdEventType.ERROR) finish(false);
    });
    ad.show().catch(() => finish(false));
  });
}

function mayReserveNow(): boolean {
  return mayReserveBanner(useAdsStore.getState(), Date.now());
}

function heightToReserve(): number {
  const screen = Dimensions.get('screen');
  return bannerHeight(Platform.OS, Dimensions.get('window').width, Math.max(screen.width, screen.height), useAdsStore.getState().bannerSize);
}

/**
 * Anchored adaptive banner in space that is reserved before the ad arrives, so an ad never
 * pushes the page about or lands under a finger that was reaching for a row.
 *
 * The space is given back when no ad will come: no consent, a failed load (at once when
 * offline), or no answer within `BANNER_WAIT_MS`. So it never leaves an empty box. Once given
 * back it stays closed while the page is in view, and is tried again on a later visit.
 */
export function AdBanner() {
  const ready = useAdsStore((state) => state.ready);
  const settled = useAdsStore((state) => state.settled);
  const [slot, setSlot] = useState<'waiting' | 'filled' | 'closed'>(() => (mayReserveNow() ? 'waiting' : 'closed'));
  const [height, setHeight] = useState(heightToReserve);

  // Ads turned out not to be allowed.
  if (slot === 'waiting' && settled && !ready) setSlot('closed');

  // A visit to the page is the one moment its layout may change.
  useFocusEffect(
    useCallback(() => {
      setHeight(heightToReserve());
      if (mayReserveNow()) setSlot((current) => (current === 'closed' ? 'waiting' : current));
    }, [])
  );

  const giveBack = useCallback(() => {
    setSlot('closed');
    useAdsStore.getState().setStatus({ bannerEmptyAt: Date.now() });
  }, []);

  useEffect(() => {
    if (slot !== 'waiting') return;
    const timer = setTimeout(giveBack, BANNER_WAIT_MS);
    return () => clearTimeout(timer);
  }, [slot, giveBack]);

  if (slot === 'closed') return null;

  const measured = (size: { height: number }, adShown: boolean) => {
    const actual = Math.round(size.height);
    if (actual <= 0) return;
    // Before the ad, take the exact height. With an ad up, only ever grow, so that it is not cut off.
    setHeight((reserved) => (adShown ? Math.max(reserved, actual) : actual));
    useAdsStore
      .getState()
      .rememberBannerSize({ width: Dimensions.get('window').width, height: actual })
      .catch(() => undefined);
  };

  return (
    <View style={[styles.banner, { height }]} accessibilityLabel={slot === 'filled' ? 'Advertisement' : undefined} testID="ad-banner">
      {ready ? (
        <BannerAd
          unitId={adUnitIds.banner}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          onSizeChange={(size) => measured(size, slot === 'filled')}
          onAdLoaded={(size) => {
            measured(size, true);
            setSlot('filled');
            useAdsStore.getState().setStatus({ bannerEmptyAt: null });
          }}
          onAdFailedToLoad={() => {
            // Also reported when a refresh fails; the ad already up then stays.
            if (slot === 'waiting') giveBack();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Against the bottom edge, so the ad stays put even if the height above it is corrected.
  banner: { alignItems: 'center', justifyContent: 'flex-end', width: '100%' },
});
