import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import { create } from 'zustand';

import { addFix, EMPTY_TRACK, type TrackState } from '@/domain/geo';

const KEEP_AWAKE_TAG = 'milesnap-trip';

export type TrackerError = 'permission' | 'services-off' | 'unavailable';

interface TrackerState {
  tracking: boolean;
  startedAt: number | null;
  distanceM: number;
  /** True once the first usable GPS fix has arrived. */
  hasFix: boolean;
  error: TrackerError | null;
  start: () => Promise<boolean>;
  /** Stops tracking and returns what was measured. */
  stop: () => { distanceM: number; durationS: number };
  dismissError: () => void;
}

// Kept outside the store: neither value should trigger a render.
let subscription: Location.LocationSubscription | null = null;
let track: TrackState = EMPTY_TRACK;

/**
 * Foreground GPS trip timer. Tracks only while MileSnap is on screen (the display is
 * kept awake for the duration), so it needs the ordinary "while using the app"
 * location permission and no background-location declaration on Google Play.
 */
export const useTripTracker = create<TrackerState>((set, get) => ({
  tracking: false,
  startedAt: null,
  distanceM: 0,
  hasFix: false,
  error: null,

  start: async () => {
    if (get().tracking) return true;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        set({ error: 'permission' });
        return false;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        set({ error: 'services-off' });
        return false;
      }

      track = EMPTY_TRACK;
      set({ tracking: true, startedAt: Date.now(), distanceM: 0, hasFix: false, error: null });

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 5 },
        (location) => {
          track = addFix(track, {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            accuracy: location.coords.accuracy,
            timestamp: location.timestamp,
          });
          set({ distanceM: track.distanceM, hasFix: track.anchor !== null });
        }
      );
      // A stop() may have landed while the subscription was being created.
      if (!get().tracking) {
        subscription.remove();
        subscription = null;
        return false;
      }
      await activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
      return true;
    } catch {
      subscription?.remove();
      subscription = null;
      set({ tracking: false, startedAt: null, error: 'unavailable' });
      return false;
    }
  },

  stop: () => {
    const { startedAt } = get();
    subscription?.remove();
    subscription = null;
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    const result = {
      distanceM: Math.round(track.distanceM),
      durationS: startedAt ? Math.max(0, Math.round((Date.now() - startedAt) / 1000)) : 0,
    };
    track = EMPTY_TRACK;
    set({ tracking: false, startedAt: null, distanceM: 0, hasFix: false });
    return result;
  },

  dismissError: () => set({ error: null }),
}));
