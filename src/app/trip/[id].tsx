import { useLocalSearchParams } from 'expo-router';

import type { Trip, TripInput } from '@/domain';
import { leave } from '@/features/navigation';
import { TripForm } from '@/features/TripForm';
import { useDataStore } from '@/store/dataStore';
import { EmptyState, FlowScreen, celebrate, confirm, notify, toast } from '@/ui';

function EditTrip({ trip }: { trip: Trip }) {
  const save = async (input: TripInput): Promise<boolean> => {
    try {
      await useDataStore.getState().edit('trips', trip.id, input);
      leave();
      celebrate('Trip updated.');
      return true;
    } catch {
      notify('Could not save', 'The trip was not saved. Please try again.');
      return false;
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this trip?',
      message: 'It will be removed from your log and reports. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      leave();
      await useDataStore.getState().remove('trips', trip.id);
      toast('Trip deleted');
    } catch {
      notify('Could not delete', 'The trip was not deleted. Please try again.');
    }
  };

  return <TripForm trip={trip} onSave={save} onDelete={() => remove().catch(() => undefined)} />;
}

export default function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useDataStore((state) => state.trips.find((candidate) => candidate.id === Number(id)));

  if (!trip) {
    return (
      <FlowScreen title="Edit trip">
        <EmptyState scene="wrong" title="Trip not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  // Keyed so the fields reload if a different trip is opened in the same page instance.
  return <EditTrip key={trip.id} trip={trip} />;
}
