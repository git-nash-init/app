import { useEffect, useState } from 'react';

import { maybeShowInterstitial } from '@/ads/flows';
import { formatMoney, type TripInput } from '@/domain';
import { leave } from '@/features/navigation';
import { TripForm } from '@/features/TripForm';
import { useDataStore } from '@/store/dataStore';
import { useHandoff } from '@/store/handoffStore';
import { useSettingsStore } from '@/store/settingsStore';
import { celebrate, notify } from '@/ui';

export default function NewTripScreen() {
  const [measured] = useState(() => useHandoff.getState().trip);
  // Taken over by this form, so opening the form again starts empty.
  useEffect(() => useHandoff.getState().set({ trip: null }), []);

  const save = async (input: TripInput, deductionMinor: number) => {
    try {
      await useDataStore.getState().addTrip(input);
    } catch {
      notify('Could not save', 'The trip was not saved. Please try again.');
      return;
    }
    leave();
    celebrate(
      input.purpose === 'business' ? `Trip saved. ${formatMoney(deductionMinor, useSettingsStore.getState().settings.currency)} deducted.` : 'Trip saved.'
    );
    // A natural pause: the cap in ads/gating decides whether anything is shown.
    maybeShowInterstitial('log_saved').catch(() => undefined);
  };

  return <TripForm trip={null} measured={measured} onSave={save} />;
}
