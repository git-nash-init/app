import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { initAds } from '@/ads/sdk';
import { seedSampleData } from '@/db/seed';
import { useDataStore } from '@/store/dataStore';
import { useEntitlementsStore } from '@/store/entitlementsStore';
import { useSettingsStore } from '@/store/settingsStore';

export type BootState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

/**
 * Start-up order matters:
 *  1. open the database and load everything the first screen needs (splash stays up);
 *  2. show the app;
 *  3. only then start consent + ads, so a slow network can never delay the UI.
 */
export function useAppBootstrap(): { boot: BootState; retry: () => void } {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await useSettingsStore.getState().load();
        await Promise.all([useDataStore.getState().load(), useEntitlementsStore.getState().load()]);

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
      } finally {
        SplashScreen.hideAsync().catch(() => undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    if (boot.status !== 'ready') return;
    initAds().catch(() => undefined);
    // Consent may have failed offline; try again whenever the app returns to the foreground.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') initAds().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [boot.status]);

  const retry = useCallback(() => {
    setBoot({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  return { boot, retry };
}
