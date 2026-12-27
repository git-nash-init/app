import { router } from 'expo-router';
import { Fragment } from 'react';

import { formatDistance, formatRate, todayIso, VEHICLE_LABEL, vehicleCostsFor, REGIONS, describeShare, type Vehicle } from '@/domain';
import { VEHICLE_ICON } from '@/features/activity';
import { missingRate } from '@/features/rates';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useLog } from '@/store/useLog';
import { Card, Divider, EmptyState, FlowScreen, ListRow, ROW_INSET, Text } from '@/ui';

export default function VehiclesScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const vehicles = useDataStore((state) => state.vehicles);
  const log = useLog();
  const costs = vehicleCostsFor(log, REGIONS[settings.region].taxYearStart, todayIso(), settings.currency);

  const describe = (vehicle: Vehicle): string => {
    const parts = [vehicle.name === VEHICLE_LABEL[vehicle.kind] ? '' : VEHICLE_LABEL[vehicle.kind]];
    if (vehicle.retired) parts.push('No longer used');
    const row = costs.find((cost) => cost.vehicle?.id === vehicle.id);
    if (row && row.source !== 'none') parts.push(describeShare(row));
    if (settings.rateMode !== 'actual' && vehicle.ownRate !== null) parts.push(formatRate(vehicle.ownRate, settings.currency, settings.distanceUnit));
    else if (!vehicle.retired && missingRate(settings, vehicle)) parts.push('Needs a rate');
    const reading = log.readings.find((candidate) => candidate.vehicleId === vehicle.id);
    if (reading) parts.push(`last reading ${formatDistance(reading.readingM, settings.distanceUnit)}`);
    return parts.filter(Boolean).join(', ') || 'Tap to add an odometer reading';
  };

  return (
    <FlowScreen
      title="Vehicles"
      primary={{ label: 'Add a vehicle', icon: 'plus', onPress: () => router.push('/vehicles/new'), testID: 'add-vehicle' }}>
      <Card padded={false}>
        {vehicles.length === 0 ? (
          <EmptyState
            scene="trips"
            title="No vehicle added"
            body="MileSnap counts every trip as a car until you add one. Add yours to record odometer readings or to use a different rate."
          />
        ) : (
          vehicles.map((vehicle, index) => (
            <Fragment key={vehicle.id}>
              {index > 0 ? <Divider inset={ROW_INSET} /> : null}
              <ListRow
                icon={VEHICLE_ICON[vehicle.kind]}
                iconTone={vehicle.retired ? 'neutral' : 'paint'}
                title={vehicle.name}
                badge={vehicle.isDefault && vehicles.length > 1 ? 'Usual' : undefined}
                subtitle={describe(vehicle)}
                wrap
                chevron
                onPress={() => router.push({ pathname: '/vehicles/[id]', params: { id: String(vehicle.id) } })}
                testID={`vehicle-${vehicle.name}`}
              />
            </Fragment>
          ))
        )}
      </Card>
      <Text variant="small" color="textMuted">
        Two odometer readings, for example one now and one next month, show how much of your driving is for work.
      </Text>
    </FlowScreen>
  );
}
