import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  checkDistance,
  distanceText,
  effectiveSchedule,
  formatMoney,
  previewDeduction,
  type Trip,
  type TripInput,
  type TripPurpose,
} from '@/domain';
import { describeRate, describeRateSource } from '@/features/rates';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, DateField, EmptyState, Field, FlowScreen, Segmented, Text, confirm, notify, space, toast } from '@/ui';

function close(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Editing keeps everything on one page: the user is fixing one thing, not starting over. */
function EditTrip({ trip }: { trip: Trip }) {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const unit = settings.distanceUnit;

  const [date, setDate] = useState(trip.date);
  const [startLabel, setStartLabel] = useState(trip.startLabel);
  const [endLabel, setEndLabel] = useState(trip.endLabel);
  const [distance, setDistance] = useState(distanceText(trip.distanceM, unit));
  const [purpose, setPurpose] = useState<TripPurpose>(trip.purpose);
  const [notes, setNotes] = useState(trip.notes);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const { metres, error } = checkDistance(distance, unit);
  const schedule = useMemo(() => effectiveSchedule(settings), [settings]);
  const deduction = useMemo(
    () =>
      previewDeduction(
        trips.filter((other) => other.id !== trip.id),
        { date, purpose, distanceM: metres },
        schedule
      ),
    [trips, trip.id, date, purpose, metres, schedule]
  );
  const business = purpose === 'business';

  const save = async () => {
    setSubmitted(true);
    if (error) return;
    const input: TripInput = {
      date,
      startLabel: startLabel.trim(),
      endLabel: endLabel.trim(),
      purpose,
      distanceM: metres,
      durationS: trip.durationS,
      source: trip.source,
      notes: notes.trim(),
    };
    setSaving(true);
    try {
      await useDataStore.getState().editTrip(trip.id, input);
      toast('Trip updated');
      close();
    } catch {
      notify('Could not save', 'The trip was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this trip?',
      message: 'It will be removed from your log and reports. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await useDataStore.getState().removeTrip(trip.id);
      toast('Trip deleted');
      close();
    } catch {
      notify('Could not delete', 'The trip was not deleted. Please try again.');
    }
  };

  return (
    <FlowScreen
      title="Edit trip"
      primary={{ label: 'Save changes', icon: 'check', onPress: () => save().catch(() => undefined), loading: saving, testID: 'trip-save' }}
      secondary={{ label: 'Delete trip', icon: 'trash-can-outline', variant: 'danger', onPress: () => remove().catch(() => undefined), testID: 'trip-delete' }}>
      <Segmented
        label="Trip purpose"
        value={purpose}
        onChange={setPurpose}
        options={[
          { value: 'business', label: 'Business' },
          { value: 'personal', label: 'Personal' },
        ]}
      />
      <DateField label="Date" value={date} onChange={setDate} />
      <Field
        large
        label="Distance"
        value={distance}
        onChangeText={setDistance}
        keyboardType="decimal-pad"
        placeholder="0.0"
        suffix={unit}
        error={submitted ? error : null}
        helper={trip.source === 'gps' ? 'Measured by GPS. Adjust it if needed.' : undefined}
        testID="trip-distance"
      />
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Field label="From" value={startLabel} onChangeText={setStartLabel} placeholder="Home office" maxLength={80} testID="trip-from" />
        </View>
        <View style={styles.flex}>
          <Field label="To" value={endLabel} onChangeText={setEndLabel} placeholder="Client site" maxLength={80} testID="trip-to" />
        </View>
      </View>
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Purpose of the trip" maxLength={200} multiline />

      <Card tone={business ? 'tint' : 'surface'} style={styles.deduction} accessible>
        <Text variant="label" color={business ? 'accent' : 'textMuted'}>
          {business ? 'Deduction for this trip' : 'Personal trips are logged, not deducted'}
        </Text>
        {business ? (
          <>
            <Text variant="headline" tabular testID="trip-deduction">
              {formatMoney(deduction, settings.currency)}
            </Text>
            <Text variant="small" color="textMuted">
              {describeRateSource(settings, date)}: {describeRate(settings, date)}
            </Text>
          </>
        ) : null}
      </Card>
    </FlowScreen>
  );
}

export default function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useDataStore((state) => state.trips.find((candidate) => candidate.id === Number(id)));

  if (!trip) {
    return (
      <FlowScreen title="Edit trip">
        <EmptyState icon="map-marker-off-outline" title="Trip not found" body="It may have been deleted." actionLabel="Go back" onAction={close} />
      </FlowScreen>
    );
  }
  // Keyed so the fields reload if a different trip is opened in the same page instance.
  return <EditTrip key={trip.id} trip={trip} />;
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  deduction: { gap: space.xxs },
});
