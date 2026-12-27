import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { formatDuration, metresToUnit } from '@/domain';
import { openTripForm } from '@/features/entry';
import { leave } from '@/features/navigation';
import { Road } from '@/features/RoadHero';
import { useTripTracker, type TrackerError } from '@/services/tripTracker';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, FlowScreen, Odometer, SceneArt, Text, confirm, space, toast, useColors } from '@/ui';

const TRACKER_ERROR: Record<TrackerError, { title: string; body: string; settings: boolean }> = {
  permission: {
    title: 'Location permission is off',
    body: 'Allow location "while using the app" to measure trips, or type the distance instead.',
    settings: true,
  },
  'services-off': {
    title: 'Location is turned off',
    body: "Turn on Location in your phone's settings, then try again.",
    settings: false,
  },
  unavailable: {
    title: 'GPS is not available right now',
    body: 'You can still type the distance for this trip.',
    settings: false,
  },
};

/** Ticks by itself, so the page and its buttons are not redrawn every second. */
function TripClock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Text variant="headline" color="onPrimary" tabular testID="tracker-time">
      {formatDuration(Math.max(0, Math.round((now - startedAt) / 1000)))}
    </Text>
  );
}

export default function TrackTripScreen() {
  const colors = useColors();
  const unit = useSettingsStore((state) => state.settings.distanceUnit);
  const tracker = useTripTracker();
  const { tracking, start } = tracker;

  // Opening this page is the request to start: the location prompt appears here, in context.
  useEffect(() => {
    if (!useTripTracker.getState().tracking) start().catch(() => undefined);
  }, [start]);

  const stop = () => {
    const result = tracker.stop();
    if (result.distanceM < 50) {
      toast('No distance was measured. Type it instead.');
      openTripForm(null, true);
      return;
    }
    openTripForm(result, true);
  };

  const cancel = async () => {
    if (tracker.distanceM >= 50) {
      const ok = await confirm({
        title: 'Discard this trip?',
        message: 'The distance measured so far will be lost.',
        confirmLabel: 'Discard',
        destructive: true,
      });
      if (!ok) return;
    }
    tracker.stop();
    leave();
  };

  if (!tracking) {
    const error = tracker.error ? TRACKER_ERROR[tracker.error] : null;
    return (
      <FlowScreen
        title="Track a trip"
        hero={<SceneArt scene={error ? 'empty' : 'trips'} ratio={16 / 10} />}
        heading={error ? error.title : 'Starting the trip timer'}
        lead={
          error
            ? error.body
            : 'Allow location when your phone asks. MileSnap uses it only while a trip is running, to measure the distance.'
        }
        primary={error ? { label: 'Try again', icon: 'refresh', onPress: () => start().catch(() => undefined), testID: 'tracker-retry' } : undefined}
        secondary={error ? { label: 'Type the distance', variant: 'outlined', onPress: () => openTripForm(null, true), testID: 'tracker-manual' } : undefined}>
        {error?.settings ? (
          <Button label="Open app settings" icon="cog" variant="outlined" onPress={() => Linking.openSettings().catch(() => undefined)} />
        ) : null}
      </FlowScreen>
    );
  }

  const distance = metresToUnit(tracker.distanceM, unit);
  const whole = Math.floor(distance);

  return (
    <FlowScreen
      title="Trip in progress"
      primary={{ label: 'Stop and save', icon: 'flag-checkered', onPress: stop, testID: 'tracker-stop' }}
      secondary={{ label: 'Discard this trip', onPress: () => cancel().catch(() => undefined), testID: 'tracker-cancel' }}
      hero={
        <View style={{ backgroundColor: colors.primary }}>
          <View style={styles.panel}>
            <View style={styles.status} accessibilityLiveRegion="polite">
              {tracker.hasFix ? <View style={styles.dot} /> : <ActivityIndicator size="small" color={colors.onPrimary} />}
              <Text variant="bodyStrong" color="onPrimary">
                {tracker.hasFix ? 'Measuring your trip' : 'Finding GPS signal'}
              </Text>
            </View>
            <View style={styles.reading}>
              <Odometer value={distance.toFixed(2)} size={92} color={colors.onPrimary} testID="tracker-distance" />
              <Text variant="headline" color="onPrimary">
                {unit}
              </Text>
            </View>
            {tracker.startedAt !== null ? <TripClock startedAt={tracker.startedAt} /> : null}
          </View>
          {/* The car crosses the road once per mile or kilometre. */}
          <Road progress={distance - whole} marker={`${whole + 1} ${unit}`} />
        </View>
      }>
      <Text color="textMuted">
        Keep MileSnap open while you drive: the screen stays on so the trip keeps recording. You can use the rest of the app meanwhile and come
        back from Log Mileage.
      </Text>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  panel: { padding: space.lg, paddingBottom: space.section, gap: space.xs, alignItems: 'flex-start' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 24 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#B3261E' },
  reading: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
});
