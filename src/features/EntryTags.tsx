import { StyleSheet, View } from 'react-native';

import { isVehicleCost, type ReceiptCategory, type Vehicle } from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { Chip, Text, space } from '@/ui';

/** The vehicle new entries start with. */
export function defaultVehicleId(vehicles: readonly Vehicle[]): number | null {
  return vehicles.find((vehicle) => vehicle.isDefault)?.id ?? null;
}

/** Only fuel and upkeep belong to a vehicle. */
export function vehicleForReceipt(category: ReceiptCategory, chosen: number | null): number | null {
  return isVehicleCost({ category }) ? chosen : null;
}

interface PickerProps {
  value: number | null;
  onChange: (id: number | null) => void;
}

/** Which vehicle. Stays out of the way until there is a choice to make. */
export function VehiclePicker({ value, onChange }: PickerProps) {
  const vehicles = useDataStore((state) => state.vehicles);
  // A retired vehicle still shows on the entries that used it.
  const offered = vehicles.filter((vehicle) => !vehicle.retired || vehicle.id === value);
  if (offered.length < 2) return null;
  return (
    <View style={styles.group}>
      <Text variant="smallStrong">Vehicle</Text>
      <View style={styles.wrap} accessibilityRole="radiogroup">
        {offered.map((vehicle) => (
          <Chip key={vehicle.id} label={vehicle.name} selected={vehicle.id === value} onPress={() => onChange(vehicle.id)} testID={`vehicle-chip-${vehicle.name}`} />
        ))}
      </View>
    </View>
  );
}

/** Which client. Appears once the user has added one. Tapping the chosen client again clears it. */
export function ClientPicker({ value, onChange }: PickerProps) {
  const clients = useDataStore((state) => state.clients);
  const offered = clients.filter((client) => !client.retired || client.id === value);
  if (offered.length === 0) return null;
  return (
    <View style={styles.group}>
      <Text variant="smallStrong">Client (optional)</Text>
      <View style={styles.wrap}>
        {offered.map((client) => (
          <Chip
            key={client.id}
            label={client.name}
            selected={client.id === value}
            onPress={() => onChange(client.id === value ? null : client.id)}
            testID={`client-chip-${client.name}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.xs, alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
