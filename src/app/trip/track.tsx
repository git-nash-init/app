import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { formatDistance, formatDuration } from '@/domain';
import { startTripFlow, startTripFlowFromGps } from '@/features/tripFlow';
import { useTripTracker, type TrackerError } from '@/services/tripTracker';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, FlowScreen, Glass, Text, radius, space, toast, useColors } from '@/ui';

const TRACKER_ERROR: Record<TrackerError, { title: string; body: string; settings: boolean }> = {
  permission: {
    title: 'Location permission is off',
    body: 'Allow location "while using the app" to measure trips, or type the distance instead.',
    settings: true,
  },
  'services-off': {
    title: 'Location is turned off',
    body: "Turn on Location in your phone's quick settings, then try again.",
    settings: false,
  },
  unavailable: {
    title: 'GPS is not available right now',
    body: 'You can still type the distance for this trip.',
    settings: false,
  },
};

function useElapsedSeconds(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, Math.round((now - startedAt) / 1000));
}

/** Leaves this page for the typed-distance flow. */
function enterManually(): void {
  router.back();
  startTripFlow();
}

export default function TrackTripScreen() {
  const colors = useColors();
  const unit = useSettingsStore((state) => state.settings.distanceUnit);
  const tracker = useTripTracker();
  const elapsed = useElapsedSeconds(tracker.startedAt);
  const { tracking, start } = tracker;

  // Opening this page is the request to start: the location prompt appears here, in context.
  useEffect(() => {
    if (!useTripTracker.getState().tracking) start().catch(() => undefined);
  }, [start]);

  const stop = () => {
    const result = tracker.stop();
    if (result.distanceM < 50) {
      toast('No distance was measured. Enter it instead.');
      router.back();
      startTripFlow();
      return;
    }
    startTripFlowFromGps(result);
  };

  const cancel = () => {
    tracker.stop();
    router.back();
  };

  const error = tracker.error ? TRACKER_ERROR[tracker.error] : null;

  if (!tracking) {
    return (
      <FlowScreen
        title="GPS trip"
        heading={error ? error.title : 'Starting the trip timer'}
        lead={error ? error.body : 'Allow location when your phone asks, so MileSnap can measure the distance.'}
        primary={error ? { label: 'Try again', icon: 'refresh', onPress: () => start().catch(() => undefined), testID: 'tracker-retry' } : undefined}
        secondary={error ? { label: 'Type the distance instead', variant: 'tonal', onPress: enterManually, testID: 'tracker-manual' } : undefined}>
        {error?.settings ? (
          <Button label="Open app settings" icon="cog-outline" variant="outlined" onPress={() => Linking.openSettings().catch(() => undefined)} />
        ) : null}
      </FlowScreen>
    );
  }

  return (
    <FlowScreen
      title="GPS trip"
      primary={{ label: 'Stop and continue', icon: 'stop-circle-outline', onPress: stop, testID: 'tracker-stop' }}
      secondary={{ label: 'Cancel this trip', onPress: cancel, testID: 'tracker-cancel' }}>
      <Glass tone="selected" radius={radius.xl} style={styles.live}>
        <View style={styles.status} accessibilityLiveRegion="polite">
          <View style={[styles.dot, { backgroundColor: tracker.hasFix ? colors.primary : colors.textFaint }]} />
          <Text variant="label" color="accent">
            {tracker.hasFix ? 'Tracking your trip' : 'Finding GPS signal'}
          </Text>
        </View>
        <Text variant="stat" tabular numberOfLines={1} adjustsFontSizeToFit testID="tracker-distance">
          {formatDistance(tracker.distanceM, unit)}
        </Text>
        <Text variant="bodyLg" color="textMuted" tabular>
          {formatDuration(elapsed)} elapsed
        </Text>
      </Glass>
      <Card>
        <Text variant="small" color="textMuted">
          Keep MileSnap open while you drive. The screen stays on so the trip keeps recording. If you leave this page the timer
          carries on, and you can come back from Log Mileage.
        </Text>
      </Card>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  live: { padding: space.xl, gap: space.xs, alignItems: 'flex-start' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
