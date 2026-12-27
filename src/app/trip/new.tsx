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
  const [copy] = useState(() => useHandoff.getState().copy);
  // Taken over by this form, so opening the form again starts empty.
  useEffect(() => useHandoff.getState().set({ trip: null, copy: null }), []);

  const save = async (input: TripInput, deductionMinor: number): Promise<boolean> => {
    try {
      await useDataStore.getState().add('trips', input);
    } catch {
      notify('Could not save', 'The trip was not saved. Please try again.');
      return false;
    }
    leave();
    const { currency } = useSettingsStore.getState().settings;
    celebrate(deductionMinor > 0 ? `Trip saved. ${formatMoney(deductionMinor, currency)} deducted.` : 'Trip saved.');
    // A natural pause: the cap in ads/gating decides whether anything is shown.
    maybeShowInterstitial('log_saved').catch(() => undefined);
    return true;
  };

  return <TripForm trip={null} measured={measured} copy={copy} onSave={save} />;
}
