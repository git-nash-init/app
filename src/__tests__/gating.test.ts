import {
  ADS_FOR_EXPORT_PASS,
  BANNER_RETRY_MS,
  bannerHeight,
  canExport,
  consumeExport,
  consumeScans,
  FREE_SCANS_PER_DAY,
  grantBonusScans,
  grantExportCredit,
  grantExportPass,
  initialEntitlements,
  INTERSTITIAL_WARMUP_MS,
  mayReserveBanner,
  newSession,
  SCANS_PER_REWARD,
  scansRemaining,
  shouldShowInterstitial,
} from '@/ads/gating';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 11, 24, 12);

describe('export entitlement', () => {
  it('is locked until an ad is watched', () => {
    expect(canExport(initialEntitlements('2026-12-24'), T0)).toBe(false);
  });

  it('one credit unlocks exactly one export', () => {
    let e = grantExportCredit(initialEntitlements('2026-12-24'));
    expect(canExport(e, T0)).toBe(true);
    e = consumeExport(e, T0);
    expect(canExport(e, T0)).toBe(false);
    expect(consumeExport(e, T0).exportCredits).toBe(0);
  });

  it('a pass gives unlimited exports for 24 hours and does not burn credits', () => {
    let e = grantExportPass(grantExportCredit(initialEntitlements('2026-12-24')), T0);
    for (let i = 0; i < 5; i++) e = consumeExport(e, T0 + i * HOUR);
    expect(e.exportCredits).toBe(1);
    expect(canExport(e, T0 + 23.9 * HOUR)).toBe(true);
    e = consumeExport(e, T0 + 25 * HOUR);
    expect(canExport(e, T0 + 25 * HOUR)).toBe(false);
  });

  it('needs more than one ad for the pass', () => {
    expect(ADS_FOR_EXPORT_PASS).toBeGreaterThan(1);
  });
});

describe('daily scan quota', () => {
  it('starts with the free allowance and counts down', () => {
    let e = initialEntitlements('2026-12-24');
    expect(scansRemaining(e, '2026-12-24')).toBe(FREE_SCANS_PER_DAY);
    e = consumeScans(e, '2026-12-24', FREE_SCANS_PER_DAY);
    expect(scansRemaining(e, '2026-12-24')).toBe(0);
    expect(scansRemaining(consumeScans(e, '2026-12-24'), '2026-12-24')).toBe(0);
  });

  it('a rewarded ad adds scans for today only', () => {
    let e = consumeScans(initialEntitlements('2026-12-24'), '2026-12-24', FREE_SCANS_PER_DAY);
    e = grantBonusScans(e, '2026-12-24');
    expect(scansRemaining(e, '2026-12-24')).toBe(SCANS_PER_REWARD);
    expect(scansRemaining(e, '2026-12-25')).toBe(FREE_SCANS_PER_DAY);
    expect(consumeScans(e, '2026-12-25')).toMatchObject({ scanDay: '2026-12-25', scansUsed: 1, bonusScans: 0 });
  });
});

describe('interstitial frequency cap', () => {
  const warm = T0 + INTERSTITIAL_WARMUP_MS + 1;

  it('never shows during the first minute of a session', () => {
    const s = { ...newSession(T0), savedLogs: 4 };
    expect(shouldShowInterstitial(s, 'log_saved', T0 + 1000)).toBe(false);
    expect(shouldShowInterstitial(s, 'export_completed', T0 + 1000)).toBe(false);
  });

  it('shows only on every 4th saved log', () => {
    const session = newSession(T0);
    const shown = [1, 2, 3, 4, 5, 8].map((savedLogs) => shouldShowInterstitial({ ...session, savedLogs }, 'log_saved', warm));
    expect(shown).toEqual([false, false, false, true, false, true]);
  });

  it('may follow a completed export', () => {
    expect(shouldShowInterstitial(newSession(T0), 'export_completed', warm)).toBe(true);
  });

  it('is capped at one per session', () => {
    const s = { ...newSession(T0), interstitialsShown: 1, savedLogs: 8 };
    expect(shouldShowInterstitial(s, 'log_saved', warm)).toBe(false);
    expect(shouldShowInterstitial(s, 'export_completed', warm)).toBe(false);
  });
});

describe('space for the banner', () => {
  const pending = { ready: false, settled: false, bannerEmptyAt: null };

  it('is kept while an ad may still come, and not once it cannot', () => {
    expect(mayReserveBanner(pending, T0)).toBe(true);
    expect(mayReserveBanner({ ...pending, ready: true, settled: true }, T0)).toBe(true);
    expect(mayReserveBanner({ ...pending, settled: true }, T0)).toBe(false);
  });

  it('is not kept again right after it stayed empty', () => {
    const empty = { ready: true, settled: true, bannerEmptyAt: T0 };
    expect(mayReserveBanner(empty, T0 + BANNER_RETRY_MS - 1)).toBe(false);
    expect(mayReserveBanner(empty, T0 + BANNER_RETRY_MS)).toBe(true);
  });

  it('is as tall as the last banner at this width, or else as tall as one may be', () => {
    expect(bannerHeight('android', 411, 914, { width: 411, height: 104 })).toBe(104);
    expect(bannerHeight('android', 800, 914, { width: 411, height: 104 })).toBe(150);
    expect(bannerHeight('android', 320, 600, null)).toBe(120);
    expect(bannerHeight('ios', 375, 667, null)).toBe(90);
    expect(bannerHeight('ios', 320, 480, null)).toBe(72);
    expect(bannerHeight('ios', 320, 200, null)).toBe(50);
  });
});
