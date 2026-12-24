import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { computeTripDeductions, effectiveSchedule, formatDistance, formatDuration } from '@/domain';
import { TripRow } from '@/features/activity';
import { TripForm } from '@/features/TripForm';
import { useTripTracker, type TrackerError } from '@/services/tripTracker';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Divider, Screen, SectionHeader, Text, radius, space, toast, useColors } from '@/ui';

const TRACKER_ERROR: Record<TrackerError, { title: string; body: string; settings: boolean }> = {
  permission: {
    title: 'Location permission is off',
    body: 'Allow location "while using the app" to measure trips, or type the distance instead.',
    settings: true,
  },
  'services-off': {
    title: 'Location is turned off',
    body: 'Turn on Location in your phone\'s quick settings, then start again.',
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

export default function MileageScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const tracker = useTripTracker();
  const elapsed = useElapsedSeconds(tracker.startedAt);

  // Changing the key remounts the form: after a save (reset) or when a GPS trip ends (prefill).
  const [formKey, setFormKey] = useState(0);
  const [measured, setMeasured] = useState<{ distanceM: number; durationS: number } | null>(null);

  const deductions = useMemo(() => computeTripDeductions(trips, effectiveSchedule(settings)), [trips, settings]);
  const recent = trips.slice(0, 5);

  const stopTracking = () => {
    const result = tracker.stop();
    if (result.distanceM < 50) {
      toast('No distance was measured. Enter it manually.');
      return;
    }
    setMeasured(result);
    setFormKey((key) => key + 1);
    toast('Distance added to the form below');
  };

  const error = tracker.error ? TRACKER_ERROR[tracker.error] : null;

  return (
    <Screen title="Log Mileage" subtitle="Record a trip in seconds">
      <Card tone={tracker.tracking ? 'primary' : 'surface'} style={styles.tracker}>
        {tracker.tracking ? (
          <>
            <View style={styles.trackerHead}>
              <View style={[styles.liveDot, { backgroundColor: colors.danger }]} />
              <Text variant="label" color="onPrimaryContainer">
                {tracker.hasFix ? 'Tracking trip' : 'Finding GPS signal…'}
              </Text>
            </View>
            <View style={styles.trackerStats}>
              <View>
                <Text variant="display" color="onPrimaryContainer" tabular testID="tracker-distance">
                  {formatDistance(tracker.distanceM, settings.distanceUnit)}
                </Text>
                <Text variant="small" color="onPrimaryContainer" tabular>
                  {formatDuration(elapsed)} elapsed
                </Text>
              </View>
            </View>
            <Text variant="small" color="onPrimaryContainer">
              Keep MileSnap open while you drive. The screen stays on so the trip keeps recording.
            </Text>
            <Button label="Stop and use this distance" icon="stop-circle-outline" onPress={stopTracking} testID="tracker-stop" />
          </>
        ) : (
          <>
            <View style={styles.trackerIdle}>
              <View style={[styles.trackerIcon, { backgroundColor: colors.primaryContainer }]}>
                <MaterialCommunityIcons name="crosshairs-gps" size={24} color={colors.onPrimaryContainer} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">GPS trip timer</Text>
                <Text variant="small" color="textMuted">
                  Measures the distance while the app is open. Optional.
                </Text>
              </View>
            </View>
            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerContainer }]} accessibilityLiveRegion="polite">
                <Text variant="smallStrong" color="danger">
                  {error.title}
                </Text>
                <Text variant="small" color="danger">
                  {error.body}
                </Text>
                {error.settings ? (
                  <Button label="Open app settings" variant="text" compact block={false} onPress={() => Linking.openSettings()} />
                ) : null}
              </View>
            ) : null}
            <Button label="Start trip" icon="play-circle-outline" variant="tonal" onPress={() => tracker.start()} testID="tracker-start" />
          </>
        )}
      </Card>

      <SectionHeader title={measured ? 'Confirm GPS trip' : 'Add a trip manually'} />
      <TripForm
        key={formKey}
        measured={measured}
        onSaved={() => {
          setMeasured(null);
          setFormKey((key) => key + 1);
        }}
      />

      {recent.length > 0 ? (
        <>
          <SectionHeader title="Recent trips" />
          <Card padded={false}>
            {recent.map((trip, index) => (
              <Fragment key={trip.id}>
                {index > 0 ? <Divider inset={space.lg + 40 + space.md} /> : null}
                <TripRow trip={trip} settings={settings} deductionMinor={deductions.get(trip.id) ?? 0} />
              </Fragment>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tracker: { gap: space.md },
  trackerHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  trackerStats: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  trackerIdle: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  trackerIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  errorBox: { borderRadius: radius.md, padding: space.md, gap: space.xs },
  flex: { flex: 1 },
});
