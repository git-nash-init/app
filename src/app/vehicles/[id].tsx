import { useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  checkReading,
  currencySymbol,
  formatDate,
  formatDistance,
  numberText,
  parseRate,
  todayIso,
  unitLabel,
  VEHICLE_KINDS,
  VEHICLE_LABEL,
  type OdometerReading,
  type Vehicle,
} from '@/domain';
import { VEHICLE_ICON } from '@/features/activity';
import { leave, leaveAfterConfirm } from '@/features/navigation';
import { missingRate } from '@/features/rates';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Chip, DateField, Divider, EmptyState, Field, FlowScreen, IconButton, SectionHeader, Text, confirm, haptic, notify, space, toast } from '@/ui';

/** Readings are saved one by one as they are added, apart from the vehicle's own fields. */
function Odometer({ vehicle }: { vehicle: Vehicle }) {
  const unit = useSettingsStore((state) => state.settings.distanceUnit);
  const all = useDataStore((state) => state.readings);
  const readings = all.filter((reading) => reading.vehicleId === vehicle.id);
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayIso());
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    const checked = checkReading(text, date, unit, readings);
    if (checked.error) {
      setError(checked.error);
      haptic('warning');
      return;
    }
    try {
      await useDataStore.getState().add('readings', { vehicleId: vehicle.id, date, readingM: checked.metres });
      setText('');
      setError(null);
      toast('Reading added');
    } catch {
      notify('Could not save', 'The reading was not saved. Please try again.');
    }
  };

  const remove = async (reading: OdometerReading) => {
    const ok = await confirm({
      title: 'Delete this reading?',
      message: `${formatDistance(reading.readingM, unit)} on ${formatDate(reading.date)}.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) await useDataStore.getState().remove('readings', reading.id);
  };

  return (
    <>
      <SectionHeader title="Odometer" />
      <Field
        label={`Reading in ${unitLabel(unit, 'long')}`}
        value={text}
        onChangeText={(next) => {
          setText(next);
          setError(null);
        }}
        keyboardType="decimal-pad"
        placeholder="What the dashboard shows"
        suffix={unit}
        error={error}
        testID="odometer-reading"
      />
      <DateField label="Read on" value={date} onChange={setDate} />
      <Button label="Add reading" icon="plus" variant="dark" onPress={() => add().catch(() => undefined)} testID="odometer-add" />
      {readings.length > 0 ? (
        <Card padded={false}>
          {readings.map((reading, index) => (
            <Fragment key={reading.id}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.reading}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong" tabular>
                    {formatDistance(reading.readingM, unit)}
                  </Text>
                  <Text variant="small" color="textMuted">
                    {formatDate(reading.date)}
                  </Text>
                </View>
                <IconButton
                  icon="trash-can-outline"
                  label={`Delete reading of ${formatDate(reading.date)}`}
                  onPress={() => remove(reading).catch(() => undefined)}
                />
              </View>
            </Fragment>
          ))}
        </Card>
      ) : null}
      {readings.length === 1 ? (
        <Text variant="small" color="textMuted">
          Add a second reading later in the tax year. The distance between them is your total driving.
        </Text>
      ) : null}
    </>
  );
}

function VehicleForm({ vehicle }: { vehicle: Vehicle | null }) {
  const settings = useSettingsStore((state) => state.settings);
  const others = useDataStore((state) => state.vehicles).filter((other) => other.id !== vehicle?.id);
  const [initial] = useState(() => ({
    name: vehicle?.name ?? '',
    kind: vehicle?.kind ?? ('car' as const),
    rate: vehicle?.ownRate != null ? numberText(vehicle.ownRate) : '',
    isDefault: vehicle?.isDefault ?? others.length === 0,
  }));
  const [values, setValues] = useState<Pick<Vehicle, 'name' | 'kind' | 'isDefault'> & { rate: string }>(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const patch = (next: Partial<typeof values>) => setValues((current) => ({ ...current, ...next }));

  const perUnit = unitLabel(settings.distanceUnit, 'long').replace(/s$/, '');
  const ownRate = values.rate.trim() === '' ? null : parseRate(values.rate);
  const rateError = values.rate.trim() !== '' && ownRate === null ? `Enter an amount per ${perUnit}` : null;
  // The kind already says enough for someone with one vehicle.
  const name = values.name.trim() || VEHICLE_LABEL[values.kind];
  const dirty = Object.keys(initial).some((key) => values[key as keyof typeof initial] !== initial[key as keyof typeof initial]);
  const warning = missingRate(settings, { id: 0, kind: values.kind, ownRate } as Vehicle);

  const save = async (retired = false) => {
    setSubmitted(true);
    if (rateError) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      await useDataStore.getState().saveVehicle(vehicle?.id ?? null, { name, kind: values.kind, ownRate, isDefault: values.isDefault && !retired, retired });
      leave();
      toast(vehicle ? 'Vehicle updated' : `${name} added`);
    } catch {
      notify('Could not save', 'The vehicle was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!vehicle) return;
    const { trips, receipts, savedTrips } = useDataStore.getState();
    const used = [...trips, ...receipts, ...savedTrips].filter((entry) => entry.vehicleId === vehicle.id).length;
    if (used > 0) {
      const ok = await confirm({
        title: `Stop using ${vehicle.name}?`,
        message: `It is no longer offered for new trips. The ${used} ${used === 1 ? 'entry' : 'entries'} that used it stay in your log.`,
        confirmLabel: 'Stop using',
      });
      if (ok) await save(true);
      return;
    }
    const ok = await confirm({
      title: `Delete ${vehicle.name}?`,
      message: 'Its odometer readings are deleted too. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    leave();
    await useDataStore.getState().remove('vehicles', vehicle.id);
    toast('Vehicle deleted');
  };

  return (
    <FlowScreen
      title={vehicle ? vehicle.name : 'Add a vehicle'}
      backIcon="close"
      onBack={() => leaveAfterConfirm(dirty, 'Discard your changes?', 'What you have entered will not be saved.')}
      primary={{
        label: vehicle?.retired ? 'Use it again' : vehicle ? 'Save changes' : 'Add vehicle',
        icon: 'check-bold',
        onPress: () => save().catch(() => undefined),
        loading: saving,
        testID: 'vehicle-save',
      }}
      secondary={
        vehicle && !vehicle.retired
          ? { label: 'Remove vehicle', icon: 'trash-can-outline', variant: 'danger', onPress: () => remove().catch(() => undefined), testID: 'vehicle-remove' }
          : undefined
      }>
      <View style={styles.group}>
        <Text variant="smallStrong">Type</Text>
        <View style={styles.wrap} accessibilityRole="radiogroup">
          {VEHICLE_KINDS.map((kind) => (
            <Chip key={kind} label={VEHICLE_LABEL[kind]} icon={VEHICLE_ICON[kind]} selected={values.kind === kind} onPress={() => patch({ kind })} testID={`kind-${kind}`} />
          ))}
        </View>
      </View>
      <Field
        label="Name (optional)"
        value={values.name}
        onChangeText={(next) => patch({ name: next })}
        placeholder={VEHICLE_LABEL[values.kind]}
        maxLength={30}
        autoCapitalize="words"
        testID="vehicle-name"
      />
      {settings.rateMode === 'actual' ? null : (
        <Field
          label={`Own rate per ${perUnit} (optional)`}
          value={values.rate}
          onChangeText={(rate) => patch({ rate })}
          keyboardType="decimal-pad"
          prefix={currencySymbol(settings.currency)}
          placeholder="0"
          error={submitted ? rateError : null}
          helper={warning ? undefined : 'Leave empty to use the rate in Settings.'}
          testID="vehicle-rate"
        />
      )}
      {warning ? (
        <Card tone="warning">
          <Text variant="bodyStrong" color="onPrimary">
            {warning.replace(' in Settings, Vehicles', ' above').replace(' in Settings', ', above or in Settings,')}
          </Text>
        </Card>
      ) : null}
      {others.some((other) => !other.retired) ? (
        <Chip
          label="Fill in on new trips"
          icon={values.isDefault ? 'check-bold' : 'circle-outline'}
          selected={values.isDefault}
          onPress={() => patch({ isDefault: !values.isDefault })}
          testID="vehicle-default"
        />
      ) : null}
      {vehicle ? <Odometer vehicle={vehicle} /> : null}
      {!vehicle && others.length === 0 ? (
        <Text variant="small" color="textMuted">
          Trips and fuel receipts you have already logged will belong to this vehicle.
        </Text>
      ) : null}
    </FlowScreen>
  );
}

export default function VehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useDataStore((state) => state.vehicles.find((candidate) => candidate.id === Number(id)));
  if (id !== 'new' && !vehicle) {
    return (
      <FlowScreen title="Vehicle">
        <EmptyState scene="wrong" title="Vehicle not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  return <VehicleForm key={id} vehicle={vehicle ?? null} />;
}

const styles = StyleSheet.create({
  group: { gap: space.xs, alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  flex: { flex: 1 },
  reading: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.md, paddingRight: space.xs, minHeight: 60 },
});
