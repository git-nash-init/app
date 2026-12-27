import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { initAds } from '@/ads/sdk';
import { useAdsStore } from '@/ads/store';
import { seedSampleData } from '@/db/seed';
import { onRepaymentTap } from '@/services/reminders';
import { useDataStore } from '@/store/dataStore';
import { useEntitlementsStore } from '@/store/entitlementsStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useRemindersStore } from '@/store/remindersStore';
import { useSettingsStore } from '@/store/settingsStore';

export type BootState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

/**
 * Start-up order matters:
 *  1. open the database and load everything the first screen needs (splash stays up);
 *  2. show the app;
 *  3. only then start consent + ads, so a slow network can never delay the UI, and
 *     not before the first-run setup is finished, so the consent form never interrupts it.
 *
 * The splash screen is hidden by the root layout, once fonts are ready as well.
 */
export function useAppBootstrap(): { boot: BootState; retry: () => void } {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await useSettingsStore.getState().load();
        await Promise.all([
          useDataStore.getState().load(),
          useEntitlementsStore.getState().load(),
          useOnboardingStore.getState().load(),
          useRemindersStore.getState().load(),
          useAdsStore.getState().load(),
        ]);

        // Development builds start with sample data so every screen has something to show.
        const { firstRun, settings } = useSettingsStore.getState();
        const { trips, receipts } = useDataStore.getState();
        if (__DEV__ && firstRun && trips.length === 0 && receipts.length === 0) {
          await seedSampleData(settings);
          await useDataStore.getState().load();
        }
        if (!cancelled) setBoot({ status: 'ready' });
      } catch (error) {
        if (!cancelled) setBoot({ status: 'error', message: error instanceof Error ? error.message : String(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // After the app is shown, and never in its way.
  useEffect(() => {
    if (boot.status !== 'ready') return;
    const { rearm } = useRemindersStore.getState();
    rearm().catch(() => undefined);
    // Repaid, changed, deleted or restored: the notifications have to follow.
    return useDataStore.subscribe((now, before) => {
      const changed = now.loans !== before.loans || now.loanPayments !== before.loanPayments;
      if (changed && useRemindersStore.getState().reminders.repayments) rearm().catch(() => undefined);
    });
  }, [boot.status]);

  const onboarded = useOnboardingStore((state) => state.done);
  useEffect(() => {
    if (boot.status === 'ready' && onboarded) return onRepaymentTap(() => router.push('/loans'));
  }, [boot.status, onboarded]);

  useEffect(() => {
    if (boot.status !== 'ready' || !onboarded) return;
    initAds().catch(() => undefined);
    // Consent may have failed offline; try again whenever the app returns to the foreground.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') initAds().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [boot.status, onboarded]);

  const retry = useCallback(() => {
    setBoot({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  return { boot, retry };
}
