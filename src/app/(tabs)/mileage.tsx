import { router } from 'expo-router';
import { Fragment, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { computeTripDeductions, effectiveSchedule, formatDistance, formatMoney, formatMonthYear, inRange, monthRangeOf, todayIso } from '@/domain';
import { TripRow } from '@/features/activity';
import { openTripForm } from '@/features/entry';
import { describeRate, describeRateSource } from '@/features/rates';
import { useTripTracker } from '@/services/tripTracker';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { ActionCard, Card, Divider, EmptyState, ROW_INSET, SceneArt, Screen, SectionHeader, Sign, Text, space } from '@/ui';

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
    <Screen
      title="Log mileage"
      subtitle={`${formatDistance(month.distanceM, settings.distanceUnit)} for work in ${formatMonthYear(today)}, ${formatMoney(month.deductionMinor, settings.currency)} deducted`}
      hero={<SceneArt scene="trips" ratio={1.9} />}>
      <View style={styles.actions}>
        {tracking ? (
          <ActionCard
            tone="paint"
            icon="crosshairs-gps"
            title="Trip in progress"
            body="Open it to stop and save"
            trailing={formatDistance(liveDistanceM, settings.distanceUnit)}
            onPress={() => router.push('/trip/track')}
            testID="resume-tracking"
          />
        ) : (
          <>
            <ActionCard tone="paint" icon="pencil" title="Type in a trip" body="You know how far you drove" onPress={() => openTripForm()} testID="enter-trip" />
            <ActionCard
              tone="ink"
              icon="crosshairs-gps"
              title="Track with GPS"
              body="Measures the distance while the app is open"
              onPress={() => router.push('/trip/track')}
              testID="track-trip"
            />
          </>
        )}
      </View>

      <Sign tone="warning" style={styles.rate} accessible>
        <Text variant="title" color="onPrimary" tabular testID="mileage-rate">
          {describeRate(settings, today)}
        </Text>
        <Text variant="small" color="onPrimary">
          {describeRateSource(settings, today)}
        </Text>
      </Sign>

      <SectionHeader title="Latest trips" />
      <Card padded={false}>
        {recent.length > 0 ? (
          recent.map((trip, index) => (
            <Fragment key={trip.id}>
              {index > 0 ? <Divider inset={ROW_INSET} /> : null}
              <TripRow trip={trip} unit={settings.distanceUnit} currency={settings.currency} deductionMinor={deductions.get(trip.id) ?? 0} />
            </Fragment>
          ))
        ) : (
          <EmptyState title="No trips yet" body="Trips you log appear here, with the deduction each one earned." />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.xs },
  rate: { paddingVertical: space.sm },
});
