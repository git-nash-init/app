import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { TestIds } from 'react-native-google-mobile-ads';

interface AdsExtra {
  bannerUnitId?: string;
  interstitialUnitId?: string;
  rewardedUnitId?: string;
  usingSampleAppId?: boolean;
}

export interface AdUnitIds {
  banner: string;
  interstitial: string;
  rewarded: string;
  /** True when Google's public test units are in use. */
  test: boolean;
}

const UNIT_ID = /^ca-app-pub-\d{16}\/\d{10}$/;

/**
 * Production units are used only in a release build that was given a real AdMob App ID
 * and all three unit IDs through the environment. Every other combination — debug
 * builds, a missing or malformed ID, the sample App ID — falls back to Google's test
 * units, so tapping ads during development can never count as invalid traffic.
 */
export function resolveAdUnitIds(extra: AdsExtra | undefined, isDev: boolean): AdUnitIds {
  const test: AdUnitIds = {
    banner: TestIds.ADAPTIVE_BANNER,
    interstitial: TestIds.INTERSTITIAL,
    rewarded: TestIds.REWARDED,
    test: true,
  };
  if (isDev || !extra || extra.usingSampleAppId) return test;
  const { bannerUnitId, interstitialUnitId, rewardedUnitId } = extra;
  if (![bannerUnitId, interstitialUnitId, rewardedUnitId].every((id) => typeof id === 'string' && UNIT_ID.test(id))) {
    return test;
  }
  return { banner: bannerUnitId!, interstitial: interstitialUnitId!, rewarded: rewardedUnitId!, test: false };
}

export const adUnitIds: AdUnitIds = resolveAdUnitIds(
  (Platform.OS === 'ios' ? Constants.expoConfig?.extra?.adsIos : Constants.expoConfig?.extra?.ads) as AdsExtra | undefined,
  __DEV__
);
