import { router, useLocalSearchParams } from 'expo-router';

import { TripForm } from '@/features/TripForm';
import { useDataStore } from '@/store/dataStore';
import { EmptyState, Screen } from '@/ui';

export default function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useDataStore((state) => state.trips.find((candidate) => candidate.id === Number(id)));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen topInset={false}>
      {trip ? (
        <TripForm trip={trip} onSaved={close} onDeleted={close} />
      ) : (
        <EmptyState
          icon="map-marker-off-outline"
          title="Trip not found"
          body="It may have been deleted."
          actionLabel="Go back"
          onAction={close}
        />
      )}
    </Screen>
  );
}
