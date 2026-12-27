import type { IsoDate } from '@/domain/types';

/**
 * Pure rules for what ads unlock and how often full-screen ads may appear.
 * No SDK imports here, so the rules are unit-tested with a fake clock.
 */

export const FREE_SCANS_PER_DAY = 5;
export const SCANS_PER_REWARD = 10;
export const EXPORT_PASS_HOURS = 24;
export const ADS_FOR_EXPORT_PASS = 2;
export const SAVES_PER_INTERSTITIAL = 4;
export const MAX_INTERSTITIALS_PER_SESSION = 1;
/** No full-screen ad in the first minute, so a cold start can never open with one. */
export const INTERSTITIAL_WARMUP_MS = 60_000;

/**
 * How tall the banner will be, so its space can be kept free before it loads. The ads SDK does
 * not tell in advance: Android gets the large anchored format (320 x 100), iPhone the standard
 * one (320 x 50), each scaled to the screen's width and capped by its height.
 */
export function expectedBannerHeight(os: string, width: number, screenHeight: number): number {
  const large = os === 'android';
  const cap = large ? Math.min(150, screenHeight * 0.2) : Math.min(90, screenHeight * 0.15);
  return Math.round(Math.max(50, Math.min(cap, (width * (large ? 100 : 50)) / 320)));
}

export interface Entitlements {
  /** Single-use exports earned from one rewarded ad each. */
  exportCredits: number;
  /** Epoch ms until which exports are unlimited; 0 when no pass is active. */
  exportPassUntil: number;
  /** The local day the scan counters belong to. */
  scanDay: IsoDate;
  scansUsed: number;
  /** Extra scans earned today from rewarded ads. They do not roll over. */
  bonusScans: number;
}

export function initialEntitlements(today: IsoDate): Entitlements {
  return { exportCredits: 0, exportPassUntil: 0, scanDay: today, scansUsed: 0, bonusScans: 0 };
}

export function hasExportPass(e: Entitlements, now: number): boolean {
  return e.exportPassUntil > now;
}

export function canExport(e: Entitlements, now: number): boolean {
  return hasExportPass(e, now) || e.exportCredits > 0;
}

/** Spends one credit unless a pass is active. Returns the state unchanged when nothing can be spent. */
export function consumeExport(e: Entitlements, now: number): Entitlements {
  if (hasExportPass(e, now) || e.exportCredits <= 0) return e;
  return { ...e, exportCredits: e.exportCredits - 1 };
}

export function grantExportCredit(e: Entitlements): Entitlements {
  return { ...e, exportCredits: e.exportCredits + 1 };
}

export function grantExportPass(e: Entitlements, now: number): Entitlements {
  return { ...e, exportPassUntil: now + EXPORT_PASS_HOURS * 3_600_000 };
}

function rolledOver(e: Entitlements, today: IsoDate): Entitlements {
  return e.scanDay === today ? e : { ...e, scanDay: today, scansUsed: 0, bonusScans: 0 };
}

export function scansRemaining(e: Entitlements, today: IsoDate): number {
  const current = rolledOver(e, today);
  return Math.max(0, FREE_SCANS_PER_DAY + current.bonusScans - current.scansUsed);
}

export function consumeScans(e: Entitlements, today: IsoDate, count = 1): Entitlements {
  const current = rolledOver(e, today);
  return { ...current, scansUsed: current.scansUsed + Math.max(0, count) };
}

export function grantBonusScans(e: Entitlements, today: IsoDate): Entitlements {
  const current = rolledOver(e, today);
  return { ...current, bonusScans: current.bonusScans + SCANS_PER_REWARD };
}

export interface SessionAdState {
  startedAt: number;
  interstitialsShown: number;
  savedLogs: number;
}

export type InterstitialTrigger = 'log_saved' | 'export_completed';

export function newSession(now: number): SessionAdState {
  return { startedAt: now, interstitialsShown: 0, savedLogs: 0 };
}

/**
 * Whether a full-screen ad may follow this moment. `state.savedLogs` must already
 * include the save that triggered the check.
 */
export function shouldShowInterstitial(state: SessionAdState, trigger: InterstitialTrigger, now: number): boolean {
  if (state.interstitialsShown >= MAX_INTERSTITIALS_PER_SESSION) return false;
  if (now - state.startedAt < INTERSTITIAL_WARMUP_MS) return false;
  if (trigger === 'export_completed') return true;
  return state.savedLogs > 0 && state.savedLogs % SAVES_PER_INTERSTITIAL === 0;
}
