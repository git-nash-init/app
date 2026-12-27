import { act } from 'react';
import { createRoot, type Root } from 'test-renderer';

import { BANNER_RETRY_MS, BANNER_WAIT_MS } from '@/ads/gating';
import { AdBanner, initAds } from '@/ads/sdk';
import { useAdsStore } from '@/ads/store';

const mockConsent = { gatherConsent: jest.fn(), getConsentInfo: jest.fn() };
/** What the page's navigator would call each time the page comes into view. */
let mockVisit: () => void = () => undefined;

jest.mock('@/db/kvRepo', () => ({ kvGet: jest.fn(async () => null), kvSet: jest.fn(async () => undefined) }));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => {
    mockVisit = effect;
    jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]);
  },
}));
jest.mock('react-native-google-mobile-ads', () => {
  const fullScreenAd = { createForAdRequest: () => ({ addAdEventsListener: () => undefined, load: () => undefined, removeAllListeners: () => undefined }) };
  return {
    __esModule: true,
    default: () => ({ initialize: async () => [] }),
    AdEventType: {},
    RewardedAdEventType: {},
    AdsConsent: { gatherConsent: () => mockConsent.gatherConsent(), getConsentInfo: () => mockConsent.getConsentInfo() },
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
    BannerAd: 'BannerAd',
    BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: 'ANCHORED_ADAPTIVE_BANNER' },
    InterstitialAd: fullScreenAd,
    RewardedAd: fullScreenAd,
    TestIds: { ADAPTIVE_BANNER: 'google-test-banner', INTERSTITIAL: 'google-test-interstitial', REWARDED: 'google-test-rewarded' },
  };
});

const AD = { width: 320, height: 64 };
let root: Root;

const find = (test: (props: Record<string, unknown>, type: string) => boolean) => root.container.queryAll((node) => test(node.props, node.type))[0];
const space = () => find((props) => props.testID === 'ad-banner');
const ad = () => find((_, type) => type === 'BannerAd');
const height = () => [space()?.props.style].flat().reduce((found, style) => style?.height ?? found, 0);
const sdk = (event: 'onSizeChange' | 'onAdLoaded' | 'onAdFailedToLoad', payload: unknown = AD) => act(async () => ad().props[event](payload));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const visit = () => act(async () => mockVisit());
const start = (canRequestAds: boolean) => {
  mockConsent.gatherConsent.mockResolvedValue({ canRequestAds });
  return act(async () => initAds());
};

beforeEach(async () => {
  jest.useFakeTimers();
  useAdsStore.setState(useAdsStore.getInitialState());
  root = createRoot();
  await act(async () => root.render(<AdBanner />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

it('keeps the space from the first frame, and an ad does not change it', async () => {
  const reserved = height();
  expect(reserved).toBeGreaterThanOrEqual(50);
  expect(ad()).toBeUndefined();

  await start(true);
  expect(height()).toBe(reserved);
  expect(ad().props.unitId).toBe('google-test-banner');
  expect(space().props.accessibilityLabel).toBeUndefined();

  await sdk('onAdLoaded');
  expect(height()).toBe(reserved);
  expect(space().props.accessibilityLabel).toBe('Advertisement');
  // The next visit fits the ad exactly.
  await visit();
  expect(height()).toBe(AD.height);
});

it('takes the exact height when the SDK gives it before the ad', async () => {
  await start(true);
  await sdk('onSizeChange');
  expect(height()).toBe(AD.height);
  await sdk('onAdLoaded');
  expect(height()).toBe(AD.height);
});

it('makes room for an ad taller than expected instead of cutting it off', async () => {
  await start(true);
  await sdk('onAdLoaded', { width: 320, height: 200 });
  expect(height()).toBe(200);
});

it('gives the space back when ads are not allowed', async () => {
  await start(false);
  expect(space()).toBeUndefined();
  await visit();
  expect(space()).toBeUndefined();
});

it('gives the space back when offline without an earlier consent, and waits for a new visit once online', async () => {
  mockConsent.gatherConsent.mockRejectedValue(new Error('offline'));
  mockConsent.getConsentInfo.mockRejectedValue(new Error('offline'));
  await act(async () => initAds());
  expect(space()).toBeUndefined();

  await start(true);
  expect(space()).toBeUndefined();
  await visit();
  expect(ad()).toBeDefined();
});

it('gives the space back after a failed load, and tries again on a later visit only', async () => {
  await start(true);
  await sdk('onAdFailedToLoad', new Error('network-error'));
  expect(space()).toBeUndefined();

  await visit();
  expect(space()).toBeUndefined();
  await wait(BANNER_RETRY_MS);
  expect(space()).toBeUndefined();
  await visit();
  expect(ad()).toBeDefined();
});

it.each([
  ['consent', false],
  ['the ad', true],
])('does not wait for %s for ever', async (_, ready) => {
  if (ready) await start(true);
  await wait(BANNER_WAIT_MS - 1);
  expect(space()).toBeDefined();
  await wait(1);
  expect(space()).toBeUndefined();
});

it('keeps the ad when a refresh fails', async () => {
  await start(true);
  await sdk('onAdLoaded');
  await sdk('onAdFailedToLoad', new Error('network-error'));
  await wait(BANNER_WAIT_MS);
  expect(ad()).toBeDefined();
});
