import { router } from 'expo-router';
import { Fragment, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  costsAdvice,
  formatDistance,
  formatMoney,
  formatMonthYear,
  inRange,
  monthRangeOf,
  percentText,
  REGIONS,
  todayIso,
  vehicleCostsFor,
} from '@/domain';
import { TripRow } from '@/features/activity';
import { openTripForm } from '@/features/entry';
import { RegularTrips } from '@/features/RegularTrips';
import { describeRate, describeRateSource, missingRate } from '@/features/rates';
import { useTripTracker } from '@/services/tripTracker';
import { useSettingsStore } from '@/store/settingsStore';
import { useLog, useWorth } from '@/store/useLog';
import { ActionCard, Button, Card, Divider, EmptyState, ROW_INSET, SceneArt, Screen, SectionHeader, Sign, Text, space } from '@/ui';

export default function MileageScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const log = useLog();
  const { trips } = log;
  const tracking = useTripTracker((state) => state.tracking);
  const liveDistanceM = useTripTracker((state) => state.distanceM);

  const today = todayIso();
  const deductions = useWorth(log).trips;
  const actual = settings.rateMode === 'actual';
  const vehicle = log.vehicles.find((candidate) => candidate.isDefault) ?? null;
  const costs = useMemo(
    () => (actual ? vehicleCostsFor(log, REGIONS[settings.region].taxYearStart, today, settings.currency) : []),
    [actual, log, settings.region, settings.currency, today]
  );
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
  const known = costs.filter((row) => row.source !== 'none');
  const workShareText =
    known.length === 0
      ? 'Work share not known yet'
      : known.length === 1
        ? `${percentText(known[0].share)} of your driving is for work`
        : known.map((row) => `${row.vehicle?.name ?? 'Vehicle'} ${percentText(row.share)}`).join(', ');

  return (
    <Screen
      title="Log mileage"
      subtitle={`${formatDistance(month.distanceM, settings.distanceUnit)} for work in ${formatMonthYear(today)}${
        actual ? '' : `, ${formatMoney(month.deductionMinor, settings.currency)} deducted`
      }`}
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

      <RegularTrips limit={4} />

      <Sign tone="warning" style={styles.rate} accessible>
        <Text variant="title" color="onPrimary" tabular testID="mileage-rate">
          {actual ? workShareText : describeRate(settings, today, vehicle)}
        </Text>
        <Text variant="small" color="onPrimary">
          {actual
            ? (costsAdvice(costs) ?? 'From your odometer readings, for this tax year')
            : (missingRate(settings, vehicle) ?? (vehicle?.ownRate != null ? `Your own rate for ${vehicle.name}` : describeRateSource(settings, today)))}
        </Text>
      </Sign>
      {actual ? (
        <Button label="Add an odometer reading" icon="speedometer" variant="outlined" onPress={() => router.push('/vehicles')} testID="open-odometer" />
      ) : null}

      <SectionHeader title="Latest trips" />
      <Card padded={false}>
        {recent.length > 0 ? (
          recent.map((trip, index) => (
            <Fragment key={trip.id}>
              {index > 0 ? <Divider inset={ROW_INSET} /> : null}
              <TripRow trip={trip} unit={settings.distanceUnit} currency={settings.currency} deductionMinor={actual ? undefined : (deductions.get(trip.id) ?? 0)} />
            </Fragment>
          ))
        ) : (
          <EmptyState title="No trips yet" body={actual ? 'Trips you log appear here.' : 'Trips you log appear here, with the deduction each one earned.'} />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.xs },
  rate: { paddingVertical: space.sm },
});
