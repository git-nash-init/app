import { router } from 'expo-router';
import { Fragment } from 'react';

import { formatDistance, formatRate, type Client } from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, Divider, EmptyState, FlowScreen, ListRow, ROW_INSET } from '@/ui';

export default function ClientsScreen() {
  const { currency, distanceUnit } = useSettingsStore((state) => state.settings);
  const clients = useDataStore((state) => state.clients);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);

  const describe = (client: Client): string => {
    const driven = trips.filter((trip) => trip.clientId === client.id && trip.purpose === 'business').reduce((sum, trip) => sum + trip.distanceM, 0);
    const bills = receipts.filter((receipt) => receipt.clientId === client.id).length;
    return [
      client.retired ? 'No longer used' : '',
      client.rate !== null ? `Pays ${formatRate(client.rate, currency, distanceUnit)}` : '',
      driven > 0 ? formatDistance(driven, distanceUnit) : '',
      bills > 0 ? `${bills} ${bills === 1 ? 'receipt' : 'receipts'}` : '',
    ]
      .filter(Boolean)
      .join(', ') || 'Nothing logged yet';
  };

  return (
    <FlowScreen title="Clients and jobs" primary={{ label: 'Add a client or job', icon: 'plus', onPress: () => router.push('/clients/new'), testID: 'add-client' }}>
      <Card padded={false}>
        {clients.length === 0 ? (
          <EmptyState
            scene="city"
            title="No clients yet"
            body="Add one, then choose it on trips and receipts. MileSnap makes a separate report per client, to claim the money back."
          />
        ) : (
          clients.map((client, index) => (
            <Fragment key={client.id}>
              {index > 0 ? <Divider inset={ROW_INSET} /> : null}
              <ListRow
                icon="account"
                iconTone={client.retired ? 'neutral' : 'paint'}
                title={client.name}
                subtitle={describe(client)}
                wrap
                chevron
                onPress={() => router.push({ pathname: '/clients/[id]', params: { id: String(client.id) } })}
                testID={`client-${client.name}`}
              />
            </Fragment>
          ))
        )}
      </Card>
    </FlowScreen>
  );
}
