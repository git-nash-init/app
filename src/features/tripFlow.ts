import { router } from 'expo-router';

import { maybeShowInterstitial } from '@/ads/flows';
import { formatMoney, type CurrencyCode, type TripInput } from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTripDraft } from '@/store/tripDraftStore';
import { confirm, notify, toast } from '@/ui';

/** Opens the "log a trip" flow on its first page with an empty trip. */
export function startTripFlow(): void {
  useTripDraft.getState().begin(useSettingsStore.getState().settings.distanceUnit);
  router.push('/trip/new');
}

/**
 * Opens the flow from a GPS measurement. The purpose page is placed underneath, so
 * Back from the distance page still reaches it.
 */
export function startTripFlowFromGps(measured: { distanceM: number; durationS: number }): void {
  useTripDraft.getState().begin(useSettingsStore.getState().settings.distanceUnit, measured);
  router.replace('/trip/new');
  router.push('/trip/new/route');
}

/** Saves a new trip and confirms it. Returns false, after telling the user, if saving failed. */
export async function saveNewTrip(input: TripInput, deductionMinor: number, currency: CurrencyCode): Promise<boolean> {
  try {
    await useDataStore.getState().addTrip(input);
  } catch {
    notify('Could not save', 'The trip was not saved. Please try again.');
    return false;
  }
  toast(input.purpose === 'business' ? `Trip saved · ${formatMoney(deductionMinor, currency)} deduction` : 'Trip saved');
  // A natural pause: the cap in ads/gating decides whether anything is shown.
  maybeShowInterstitial('log_saved').catch(() => undefined);
  return true;
}

/** Leaves a flow and returns to the tab it was opened from. */
export function leaveFlow(): void {
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/');
}

export const TRIP_STEPS = 3;

/** Close button in the trip flow: asks first if something has been typed. */
export function confirmLeaveTrip(): void {
  const { distance, startLabel, endLabel, notes } = useTripDraft.getState();
  const dirty = Boolean(distance.trim() || startLabel.trim() || endLabel.trim() || notes.trim());
  if (!dirty) {
    leaveFlow();
    return;
  }
  confirm({
    title: 'Discard this trip?',
    message: 'What you have entered will not be saved.',
    confirmLabel: 'Discard',
    destructive: true,
  })
    .then((ok) => {
      if (ok) leaveFlow();
    })
    .catch(() => undefined);
}
