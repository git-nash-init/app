import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { maybeShowInterstitial } from '@/ads/flows';
import {
  effectiveSchedule,
  formatMoney,
  metresToUnit,
  parseDecimal,
  previewDeduction,
  todayIso,
  unitLabel,
  unitToMetres,
  type Trip,
  type TripInput,
  type TripPurpose,
  type TripSource,
} from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, DateField, Field, Segmented, Text, confirm, notify, space, toast } from '@/ui';

import { describeRate, describeRateSource } from './rates';

export interface TripFormProps {
  /** Edit mode when set; otherwise a new trip. */
  trip?: Trip;
  /** Distance measured by the GPS timer, to prefill a new trip. */
  measured?: { distanceM: number; durationS: number } | null;
  onSaved?: (kind: 'created' | 'updated') => void;
  onDeleted?: () => void;
}

function distanceText(metres: number, unit: 'mi' | 'km'): string {
  return metres > 0 ? String(Number(metresToUnit(metres, unit).toFixed(2))) : '';
}

/**
 * Remount (change `key`) to reset or to load a GPS measurement: all fields are
 * initialised once from props.
 */
export function TripForm({ trip, measured, onSaved, onDeleted }: TripFormProps) {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const unit = settings.distanceUnit;

  const [date, setDate] = useState(trip?.date ?? todayIso());
  const [startLabel, setStartLabel] = useState(trip?.startLabel ?? '');
  const [endLabel, setEndLabel] = useState(trip?.endLabel ?? '');
  const [distance, setDistance] = useState(distanceText(trip?.distanceM ?? measured?.distanceM ?? 0, unit));
  const [purpose, setPurpose] = useState<TripPurpose>(trip?.purpose ?? 'business');
  const [notes, setNotes] = useState(trip?.notes ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const source: TripSource = trip?.source ?? (measured ? 'gps' : 'manual');
  const durationS = trip?.durationS ?? measured?.durationS ?? null;

  const parsed = parseDecimal(distance);
  const distanceError =
    parsed === null || parsed <= 0
      ? `Enter the distance in ${unitLabel(unit, 'long')}`
      : parsed > 5000
        ? 'That is further than a single trip can be. Check the number.'
        : null;
  const distanceM = parsed !== null && parsed > 0 ? unitToMetres(parsed, unit) : 0;

  const schedule = useMemo(() => effectiveSchedule(settings), [settings]);
  const deduction = useMemo(
    () =>
      previewDeduction(
        trips.filter((other) => other.id !== trip?.id),
        { date, purpose, distanceM },
        schedule
      ),
    [trips, trip?.id, date, purpose, distanceM, schedule]
  );

  const save = async () => {
    setSubmitted(true);
    if (distanceError) return;
    const input: TripInput = {
      date,
      startLabel: startLabel.trim(),
      endLabel: endLabel.trim(),
      purpose,
      distanceM,
      durationS,
      source,
      notes: notes.trim(),
    };
    setSaving(true);
    try {
      if (trip) {
        await useDataStore.getState().editTrip(trip.id, input);
        toast('Trip updated');
        onSaved?.('updated');
      } else {
        await useDataStore.getState().addTrip(input);
        toast(purpose === 'business' ? `Trip saved · ${formatMoney(deduction, settings.currency)} deduction` : 'Trip saved');
        onSaved?.('created');
        // A natural pause: the cap in ads/gating decides whether anything is shown.
        maybeShowInterstitial('log_saved').catch(() => undefined);
      }
    } catch {
      notify('Could not save', 'The trip was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!trip) return;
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
      onDeleted?.();
    } catch {
      notify('Could not delete', 'The trip was not deleted. Please try again.');
    }
  };

  return (
    <View style={styles.form}>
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
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Field label="From" value={startLabel} onChangeText={setStartLabel} placeholder="Home office" maxLength={80} testID="trip-from" />
        </View>
        <View style={styles.flex}>
          <Field label="To" value={endLabel} onChangeText={setEndLabel} placeholder="Client site" maxLength={80} testID="trip-to" />
        </View>
      </View>
      <Field
        label="Distance"
        value={distance}
        onChangeText={setDistance}
        keyboardType="decimal-pad"
        placeholder="0.0"
        suffix={unit}
        error={submitted ? distanceError : null}
        helper={source === 'gps' ? 'Measured by GPS. Adjust if needed.' : undefined}
        testID="trip-distance"
      />
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Purpose of the trip" maxLength={200} multiline />

      <Card tone={purpose === 'business' ? 'primary' : 'variant'} accessible>
        <Text variant="label" color={purpose === 'business' ? 'onPrimaryContainer' : 'textMuted'}>
          {purpose === 'business' ? 'Deduction for this trip' : 'Personal trips are logged, not deducted'}
        </Text>
        {purpose === 'business' ? (
          <>
            <Text variant="headline" color="onPrimaryContainer" tabular testID="trip-deduction">
              {formatMoney(deduction, settings.currency)}
            </Text>
            <Text variant="small" color="onPrimaryContainer">
              {describeRateSource(settings, date)}: {describeRate(settings, date)}
            </Text>
          </>
        ) : null}
      </Card>

      <Button label={trip ? 'Save changes' : 'Save trip'} icon="check" onPress={save} loading={saving} testID="trip-save" />
      {trip ? <Button label="Delete trip" icon="trash-can-outline" variant="danger" onPress={remove} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  pair: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
