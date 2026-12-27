import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  checkDistance,
  distanceText,
  formatDistance,
  formatDuration,
  formatMoney,
  isRegular,
  lastDistance,
  metresToUnit,
  previewTrip,
  suggestPlaces,
  todayIso,
  type Trip,
  type TripInput,
  type TripPurpose,
} from '@/domain';
import { ClientPicker, defaultVehicleId, VehiclePicker } from '@/features/EntryTags';
import { describeRate, missingRate } from '@/features/rates';
import { repeatTrip } from '@/features/entry';
import { leaveAfterConfirm } from '@/features/navigation';
import { useDataStore } from '@/store/dataStore';
import type { MeasuredTrip, TripCopy } from '@/store/handoffStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Chip, DateField, Field, FlowScreen, Odometer, Segmented, Sign, Text, haptic, space, useColors, type FlowAction } from '@/ui';

export interface TripFormProps {
  /** The trip being edited, or null for a new one. */
  trip: Trip | null;
  measured?: MeasuredTrip | null;
  /** An earlier trip to start from. */
  copy?: TripCopy | null;
  /** Resolves false when nothing was saved. */
  onSave: (input: TripInput, deductionMinor: number) => Promise<boolean>;
  onDelete?: () => void;
}

/** Everything about one trip on one screen, with its deduction worked out as you type. */
export function TripForm({ trip, measured = null, copy = null, onSave, onDelete }: TripFormProps) {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const vehicles = useDataStore((state) => state.vehicles);
  const places = useDataStore((state) => state.places);
  const savedTrips = useDataStore((state) => state.savedTrips);
  const unit = settings.distanceUnit;

  const [initial] = useState(() => {
    const from = trip ?? copy;
    // A vehicle that is no longer used is not carried over to a new trip.
    const usable = trip !== null || vehicles.some((candidate) => candidate.id === copy?.vehicleId && !candidate.retired);
    return {
      date: trip?.date ?? todayIso(),
      from: from?.startLabel ?? '',
      to: from?.endLabel ?? '',
      distance: distanceText(from?.distanceM ?? measured?.distanceM ?? 0, unit),
      purpose: from?.purpose ?? ('business' as TripPurpose),
      notes: from?.notes ?? '',
      vehicleId: from && usable ? from.vehicleId : defaultVehicleId(vehicles),
      clientId: from?.clientId ?? null,
    };
  });
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Which end of the trip the suggestions are for. Kept when the keyboard closes, so they can still be tapped. */
  const [end, setEnd] = useState<'from' | 'to' | null>(null);
  const [keep, setKeep] = useState(false);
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

  const suggestions = end ? suggestPlaces(trips, places, values[end], values[end === 'from' ? 'to' : 'from']) : [];
  const before = gps ? null : lastDistance(others, values.from, values.to);
  const beforeText = before === null ? '' : distanceText(before, unit);
  const regular = isRegular(savedTrips, { startLabel: values.from, endLabel: values.to, purpose: values.purpose, distanceM: metres });
  const canKeep = !error && !regular && (values.from.trim() !== '' || values.to.trim() !== '');

  const save = async () => {
    setSubmitted(true);
    if (error) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      const input: TripInput = {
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
      };
      const saved = await onSave(input, business ? deduction : 0);
      if (saved && keep && canKeep) {
        const { date: _date, durationS: _duration, source: _source, ...template } = input;
        await useDataStore.getState().add('savedTrips', template);
      }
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
      {before !== null && beforeText !== values.distance ? (
        <View style={styles.wrap}>
          <Chip label={`Use ${formatDistance(before, unit)}, as last time`} icon="history" onPress={() => patch({ distance: beforeText })} testID="use-last-distance" />
        </View>
      ) : null}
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
          <Field name label="From" value={values.from} onChangeText={(from) => patch({ from })} onFocus={() => setEnd('from')} placeholder="Home" maxLength={80} testID="trip-from" />
        </View>
        <View style={styles.flex}>
          <Field name label="To" value={values.to} onChangeText={(to) => patch({ to })} onFocus={() => setEnd('to')} placeholder="Client" maxLength={80} testID="trip-to" />
        </View>
      </View>
      {end && suggestions.length > 0 ? (
        <View style={styles.wrap}>
          {suggestions.map((name) => (
            <Chip
              key={name}
              label={name}
              icon="map-marker"
              onPress={() => {
                patch({ [end]: name });
                // Straight on to the other end if that is still empty.
                setEnd(end === 'from' && !values.to.trim() ? 'to' : null);
              }}
              testID={`place-${name}`}
            />
          ))}
        </View>
      ) : null}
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
      {canKeep ? (
        <View style={styles.wrap}>
          <Chip label="Keep for one-tap logging" icon={keep ? 'check-bold' : 'repeat'} selected={keep} onPress={() => setKeep(!keep)} testID="trip-keep" />
        </View>
      ) : null}
      {trip ? (
        <Button
          label="Log this trip again today"
          icon="repeat"
          variant="outlined"
          onPress={() => repeatTrip(trip, true)}
          disabled={dirty}
          testID="trip-repeat"
        />
      ) : null}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  sign: { minHeight: 116, justifyContent: 'center', paddingVertical: space.xs },
  plain: { color: '#000000' },
  pair: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
