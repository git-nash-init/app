import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { openTripForm } from '@/features/entry';
import { RegularTrips } from '@/features/RegularTrips';
import { useDataStore } from '@/store/dataStore';
import { Button, Card, Divider, EmptyState, Field, FlowScreen, IconButton, SectionHeader, Text, notify, space } from '@/ui';

/** Regular trips and the place names offered while typing. */
export default function RegularScreen() {
  const savedTrips = useDataStore((state) => state.savedTrips);
  const places = useDataStore((state) => state.places);
  const [name, setName] = useState('');
  const known = places.some((place) => place.name.toLowerCase() === name.trim().toLowerCase());

  const add = async () => {
    if (!name.trim() || known) return;
    try {
      await useDataStore.getState().add('places', { name: name.trim() });
      setName('');
    } catch {
      notify('Could not save', 'The place was not saved. Please try again.');
    }
  };

  return (
    <FlowScreen title="Regular trips and places">
      {savedTrips.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            scene="trips"
            title="No regular trips yet"
            body="When you log a trip you drive often, choose “Keep for one-tap logging”. It then waits on the Log mileage page."
            actionLabel="Log a trip"
            onAction={() => openTripForm()}
          />
        </Card>
      ) : (
        <RegularTrips manage />
      )}
      <SectionHeader title="Places" />
      <Text variant="small" color="textMuted">
        Offered first when you fill in From and To. Places you have already used are offered too.
      </Text>
      <Field name label="Name" value={name} onChangeText={setName} placeholder="Home, office, warehouse" maxLength={80} error={known ? 'Already in the list' : null} onSubmitEditing={() => add().catch(() => undefined)} testID="place-name" />
      <Button label="Add place" icon="plus" variant="dark" onPress={() => add().catch(() => undefined)} disabled={!name.trim() || known} testID="place-add" />
      {places.length > 0 ? (
        <Card padded={false}>
          {places.map((place, index) => (
            <Fragment key={place.id}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <Text variant="bodyStrong" style={styles.flex}>
                  {place.name}
                </Text>
                <IconButton icon="trash-can-outline" label={`Remove ${place.name}`} onPress={() => useDataStore.getState().remove('places', place.id).catch(() => undefined)} />
              </View>
            </Fragment>
          ))}
        </Card>
      ) : null}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.md, paddingRight: space.xs, minHeight: 56 },
});
