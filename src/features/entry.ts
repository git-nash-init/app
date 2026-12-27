import { router } from 'expo-router';

import { useHandoff, type MeasuredTrip, type ReceiptScan, type TripCopy } from '@/store/handoffStore';

/** Opens the trip form, empty or filled in from a GPS measurement. */
export function openTripForm(measured: MeasuredTrip | null = null, replace = false): void {
  useHandoff.getState().set({ trip: measured, copy: null });
  if (replace) router.replace('/trip/new');
  else router.push('/trip/new');
}

/** Opens the trip form filled in from an earlier trip, dated today. */
export function repeatTrip(copy: TripCopy, replace = false): void {
  useHandoff.getState().set({ trip: null, copy });
  if (replace) router.replace('/trip/new');
  else router.push('/trip/new');
}

/** Opens the receipt form, empty or filled in from a scan. */
export function openReceiptForm(scan: ReceiptScan | null = null): void {
  useHandoff.getState().set({ scan });
  router.push('/receipt/new');
}
