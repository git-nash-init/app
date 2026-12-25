import { router } from 'expo-router';
import { Fragment, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  computeTripDeductions,
  effectiveSchedule,
  formatDistance,
  formatMoney,
  formatMonthYear,
  inRange,
  monthRangeOf,
  todayIso,
  unitLabel,
} from '@/domain';
import { TripRow } from '@/features/activity';
import { describeRate, describeRateSource } from '@/features/rates';
import { startTripFlow } from '@/features/tripFlow';
import { useTripTracker } from '@/services/tripTracker';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { ActionCard, Card, Divider, EmptyState, ROW_INSET, Screen, SectionHeader, StatTile, Text, space } from '@/ui';

export default function MileageScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const tracking = useTripTracker((state) => state.tracking);
  const liveDistanceM = useTripTracker((state) => state.distanceM);

  const today = todayIso();
  const deductions = useMemo(() => computeTripDeductions(trips, effectiveSchedule(settings)), [trips, settings]);
  const month = useMemo(() => {
    const range = monthRangeOf(today);
    let distanceM = 0;
    let deductionMinor = 0;
    for (const trip of trips) {
      if (trip.purpose !== 'business' || !inRange(trip.date, range)) continue;
      distanceM += trip.distanceM;
      deductionMinor += deductions.get(trip.id) ?? 0;
    }
    return { distanceM, deductionMinor };
  }, [trips, deductions, today]);
  const recent = trips.slice(0, 5);

  return (
    <Screen title="Log Mileage" subtitle="Record a trip in seconds">
      <View style={styles.actions}>
        {tracking ? (
          <ActionCard
            emphasis
            icon="crosshairs-gps"
            title="Trip in progress"
            body="Tap to see it or to stop"
            trailing={formatDistance(liveDistanceM, settings.distanceUnit)}
            onPress={() => router.push('/trip/track')}
            testID="resume-tracking"
          />
        ) : (
          <>
            <ActionCard
              emphasis
              icon="pencil-plus-outline"
              title="Enter a trip"
              body="Say where you went and how far"
              onPress={startTripFlow}
              testID="enter-trip"
            />
            <ActionCard
              icon="crosshairs-gps"
              title="Track with GPS"
              body="Measures the distance while the app is open"
              onPress={() => router.push('/trip/track')}
              testID="track-trip"
            />
          </>
        )}
      </View>

      <SectionHeader title={formatMonthYear(today)} />
      <View style={styles.tiles}>
        <StatTile
          icon="map-marker-distance"
          label={`Business ${unitLabel(settings.distanceUnit, 'long')}`}
          value={formatDistance(month.distanceM, settings.distanceUnit, false)}
        />
        <StatTile icon="cash-multiple" label="Mileage deduction" value={formatMoney(month.deductionMinor, settings.currency)} />
      </View>

      <Card style={styles.rate}>
        <Text variant="label" color="accent">
          {describeRateSource(settings, today)}
        </Text>
        <Text variant="bodyStrong" tabular testID="mileage-rate">
          {describeRate(settings, today)}
        </Text>
      </Card>

      <SectionHeader title="Recent trips" />
      {recent.length > 0 ? (
        <Card padded={false}>
          {recent.map((trip, index) => (
            <Fragment key={trip.id}>
              {index > 0 ? <Divider inset={ROW_INSET} /> : null}
              <TripRow trip={trip} settings={settings} deductionMinor={deductions.get(trip.id) ?? 0} />
            </Fragment>
          ))}
        </Card>
      ) : (
        <Card>
          <EmptyState icon="map-marker-path" title="No trips yet" body="Trips you log appear here, with the deduction each one earned." />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.sm },
  tiles: { flexDirection: 'row', gap: space.xs },
  rate: { gap: space.xxs },
});
