import { router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { byLastUse, formatDistance, todayIso, type SavedTrip } from '@/domain';
import { defaultVehicleId } from '@/features/EntryTags';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Divider, IconButton, SectionHeader, Text, celebrate, confirm, notify, space, toast } from '@/ui';

export function routeName(trip: Pick<SavedTrip, 'startLabel' | 'endLabel'>): string {
  return [trip.startLabel, trip.endLabel].filter(Boolean).join(' → ');
}

/**
 * Trips driven again and again, each logged for today with one tap. The button then
 * takes it back, for a tap by mistake. `manage` swaps in a delete button.
 */
export function RegularTrips({ limit, manage = false }: { limit?: number; manage?: boolean }) {
  const { distanceUnit } = useSettingsStore((state) => state.settings);
  const saved = useDataStore((state) => state.savedTrips);
  const trips = useDataStore((state) => state.trips);
  // Fixed while the page is open: rows must not move under a finger about to press Undo.
  const [order] = useState(() => byLastUse(saved, trips).map((entry) => entry.id));
  /** Trip just logged from each row, by saved trip. */
  const [logged, setLogged] = useState<Record<number, number>>({});
  const rows = useMemo(() => {
    const place = (entry: SavedTrip) => (order.includes(entry.id) ? order.indexOf(entry.id) : -1);
    return [...saved].sort((a, b) => place(a) - place(b));
  }, [saved, order]);
  if (rows.length === 0) return null;

  const log = async (entry: SavedTrip) => {
    const { vehicles, add } = useDataStore.getState();
    const usable = vehicles.some((vehicle) => vehicle.id === entry.vehicleId && !vehicle.retired);
    try {
      const trip = await add('trips', {
        date: todayIso(),
        startLabel: entry.startLabel,
        endLabel: entry.endLabel,
        purpose: entry.purpose,
        distanceM: entry.distanceM,
        durationS: null,
        source: 'manual',
        notes: entry.notes,
        vehicleId: usable ? entry.vehicleId : defaultVehicleId(vehicles),
        clientId: entry.clientId,
      });
      setLogged((current) => ({ ...current, [entry.id]: trip.id }));
      celebrate(`${formatDistance(entry.distanceM, distanceUnit)} logged for today.`);
    } catch {
      notify('Could not save', 'The trip was not saved. Please try again.');
    }
  };

  const undo = async (entry: SavedTrip) => {
    try {
      await useDataStore.getState().remove('trips', logged[entry.id]);
      setLogged(({ [entry.id]: _removed, ...rest }) => rest);
      toast('Trip taken back');
    } catch {
      notify('Could not undo', 'The trip is still in your log. You can delete it there.');
    }
  };

  const remove = async (entry: SavedTrip) => {
    const ok = await confirm({
      title: 'Remove this regular trip?',
      message: `${routeName(entry)} is no longer offered. Trips you logged with it stay in your log.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (ok) await useDataStore.getState().remove('savedTrips', entry.id);
  };

  return (
    <>
      <SectionHeader
        title="Regular trips"
        action={manage ? undefined : <Button label="Manage" variant="text" compact trailingIcon="arrow-right" block={false} onPress={() => router.push('/regular')} testID="manage-regular" />}
      />
      <Card padded={false}>
        {rows.slice(0, limit).map((entry, index) => {
          // The logged trip may have been deleted elsewhere since.
          const done = logged[entry.id] !== undefined && trips.some((trip) => trip.id === logged[entry.id]);
          return (
            <Fragment key={entry.id}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <View style={styles.text}>
                  <Text variant="bodyStrong" numberOfLines={2}>
                    {routeName(entry)}
                  </Text>
                  <Text variant="small" color="textMuted">
                    {formatDistance(entry.distanceM, distanceUnit)}, {entry.purpose}
                  </Text>
                </View>
                {manage ? (
                  <IconButton icon="trash-can-outline" label={`Remove ${routeName(entry)}`} onPress={() => remove(entry).catch(() => undefined)} testID={`remove-regular-${index}`} />
                ) : (
                  <Button
                    label={done ? 'Undo' : 'Log today'}
                    icon={done ? 'undo' : 'plus'}
                    variant={done ? 'outlined' : 'dark'}
                    compact
                    block={false}
                    onPress={() => (done ? undo(entry) : log(entry)).catch(() => undefined)}
                    testID={`log-regular-${index}`}
                  />
                )}
              </View>
            </Fragment>
          );
        })}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.md, paddingRight: space.sm, paddingVertical: space.sm, minHeight: 68 },
  text: { flex: 1, minWidth: 0 },
});
