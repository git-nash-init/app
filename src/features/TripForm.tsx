import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  checkDistance,
  distanceText,
  formatDuration,
  formatMoney,
  metresToUnit,
  previewTrip,
  todayIso,
  type Trip,
  type TripInput,
  type TripPurpose,
} from '@/domain';
import { ClientPicker, defaultVehicleId, VehiclePicker } from '@/features/EntryTags';
import { describeRate, missingRate } from '@/features/rates';
import { leaveAfterConfirm } from '@/features/navigation';
import { useDataStore } from '@/store/dataStore';
import type { MeasuredTrip } from '@/store/handoffStore';
import { useSettingsStore } from '@/store/settingsStore';
import { DateField, Field, FlowScreen, Odometer, Segmented, Sign, Text, haptic, space, useColors, type FlowAction } from '@/ui';

export interface TripFormProps {
  /** The trip being edited, or null for a new one. */
  trip: Trip | null;
  measured?: MeasuredTrip | null;
  onSave: (input: TripInput, deductionMinor: number) => Promise<void>;
  onDelete?: () => void;
}

/** Everything about one trip on one screen, with its deduction worked out as you type. */
export function TripForm({ trip, measured = null, onSave, onDelete }: TripFormProps) {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const vehicles = useDataStore((state) => state.vehicles);
  const unit = settings.distanceUnit;

  const [initial] = useState(() => ({
    date: trip?.date ?? todayIso(),
    from: trip?.startLabel ?? '',
    to: trip?.endLabel ?? '',
    distance: distanceText(trip?.distanceM ?? measured?.distanceM ?? 0, unit),
    purpose: trip?.purpose ?? ('business' as TripPurpose),
    notes: trip?.notes ?? '',
    vehicleId: trip ? trip.vehicleId : defaultVehicleId(vehicles),
    clientId: trip?.clientId ?? null,
  }));
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const patch = (next: Partial<typeof initial>) => setValues((current) => ({ ...current, ...next }));

  const { metres, error } = checkDistance(values.distance, unit);
  const vehicle = vehicles.find((candidate) => candidate.id === values.vehicleId) ?? null;
  const noRate = missingRate(settings, vehicle);
  const others = useMemo(() => (trip ? trips.filter((other) => other.id !== trip.id) : trips), [trips, trip]);
  const deduction = useMemo(
    () => previewTrip(others, { date: values.date, purpose: values.purpose, distanceM: metres, vehicleId: values.vehicleId }, settings, vehicles),
    [others, values.date, values.purpose, metres, values.vehicleId, settings, vehicles]
  );
  const business = values.purpose === 'business';
  const durationS = trip?.durationS ?? measured?.durationS ?? null;
  const gps = trip ? trip.source === 'gps' : measured !== null;
  const dirty = measured !== null || Object.keys(initial).some((key) => values[key as keyof typeof initial] !== initial[key as keyof typeof initial]);

  const save = async () => {
    setSubmitted(true);
    if (error) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          date: values.date,
          startLabel: values.from.trim(),
          endLabel: values.to.trim(),
          purpose: values.purpose,
          distanceM: metres,
          durationS,
          source: gps ? 'gps' : 'manual',
          notes: values.notes.trim(),
          vehicleId: values.vehicleId,
          clientId: values.clientId,
        },
        business ? deduction : 0
      );
    } finally {
      setSaving(false);
    }
  };

  const remove: FlowAction | undefined = onDelete
    ? { label: 'Delete trip', icon: 'trash-can-outline', variant: 'danger', onPress: onDelete, testID: 'trip-delete' }
    : undefined;

  return (
    <FlowScreen
      title={trip ? 'Edit trip' : 'Log a trip'}
      backIcon="close"
      onBack={() => leaveAfterConfirm(dirty, trip ? 'Discard your changes?' : 'Discard this trip?', 'What you have entered will not be saved.')}
      primary={{ label: trip ? 'Save changes' : 'Save trip', icon: 'check-bold', onPress: () => save().catch(() => undefined), loading: saving, testID: 'trip-save' }}
      secondary={remove}>
      <Sign tone={business ? 'guide' : 'plain'} style={styles.sign} accessible accessibilityLiveRegion="polite">
        {business && settings.rateMode === 'actual' ? (
          <>
            <Text variant="bodyStrong" color="onMoney">
              Business trip
            </Text>
            <Odometer value={`${metresToUnit(metres, unit).toFixed(1)} ${unit}`} size={44} color={colors.onMoney} testID="trip-deduction" />
            <Text variant="small" color="onMoney">
              Adds to the work share of your vehicle costs.
            </Text>
          </>
        ) : business ? (
          <>
            <Text variant="bodyStrong" color="onMoney">
              Deduction for this trip
            </Text>
            <Odometer value={formatMoney(deduction, settings.currency)} size={44} color={colors.onMoney} testID="trip-deduction" />
            <Text variant="small" color="onMoney">
              {noRate ?? describeRate(settings, values.date, vehicle)}
            </Text>
          </>
        ) : (
          <>
            <Text variant="bodyStrong" style={styles.plain}>
              Personal trip
            </Text>
            <Text variant="small" style={styles.plain}>
              {settings.rateMode === 'actual'
                ? 'Not deducted, but it makes your work share right.'
                : 'Kept in your log for a complete record, not deducted.'}
            </Text>
          </>
        )}
      </Sign>

      <Field
        large
        label="Distance"
        value={values.distance}
        onChangeText={(distance) => patch({ distance })}
        keyboardType="decimal-pad"
        placeholder="0"
        suffix={unit}
        autoFocus={!trip && !measured}
        error={submitted ? error : null}
        helper={gps ? `Measured by GPS${durationS ? ` in ${formatDuration(durationS)}` : ''}. Adjust it if needed.` : undefined}
        testID="trip-distance"
      />
      <Segmented<TripPurpose>
        label="Trip purpose"
        value={values.purpose}
        onChange={(purpose) => patch({ purpose })}
        options={[
          { value: 'business', label: 'Business', testID: 'purpose-business' },
          { value: 'personal', label: 'Personal', testID: 'purpose-personal' },
        ]}
      />
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Field label="From" value={values.from} onChangeText={(from) => patch({ from })} placeholder="Home" maxLength={80} testID="trip-from" />
        </View>
        <View style={styles.flex}>
          <Field label="To" value={values.to} onChangeText={(to) => patch({ to })} placeholder="Client" maxLength={80} testID="trip-to" />
        </View>
      </View>
      <VehiclePicker value={values.vehicleId} onChange={(vehicleId) => patch({ vehicleId })} />
      <ClientPicker value={values.clientId} onChange={(clientId) => patch({ clientId })} />
      <DateField label="Date" value={values.date} onChange={(date) => patch({ date })} />
      <Field
        label="Notes (optional)"
        value={values.notes}
        onChangeText={(notes) => patch({ notes })}
        placeholder="Client, job or reason for the trip"
        maxLength={200}
        multiline
        testID="trip-notes"
      />
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  sign: { minHeight: 116, justifyContent: 'center', paddingVertical: space.xs },
  plain: { color: '#000000' },
  pair: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});
