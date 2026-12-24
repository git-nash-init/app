import { router } from 'expo-router';
import { Image, StyleSheet } from 'react-native';

import {
  CATEGORY_LABEL,
  formatDate,
  formatDistance,
  formatMoney,
  type Receipt,
  type ReceiptCategory,
  type Settings,
  type Trip,
} from '@/domain';
import { type IconName, ListRow, radius } from '@/ui';

export type Entry = { kind: 'trip'; key: string; date: string; trip: Trip } | { kind: 'receipt'; key: string; date: string; receipt: Receipt };

/** Trips and receipts merged into one newest-first timeline. */
export function mergeEntries(trips: readonly Trip[], receipts: readonly Receipt[]): Entry[] {
  const entries: Entry[] = [
    ...trips.map((trip): Entry => ({ kind: 'trip', key: `t${trip.id}`, date: trip.date, trip })),
    ...receipts.map((receipt): Entry => ({ kind: 'receipt', key: `r${receipt.id}`, date: receipt.date, receipt })),
  ];
  return entries.sort((a, b) => (a.date === b.date ? (a.key < b.key ? 1 : -1) : a.date < b.date ? 1 : -1));
}

export const CATEGORY_ICON: Record<ReceiptCategory, IconName> = {
  fuel: 'gas-station-outline',
  meals: 'silverware-fork-knife',
  tools: 'tools',
  supplies: 'package-variant-closed',
  software: 'laptop',
  other: 'dots-horizontal-circle-outline',
};

export function tripTitle(trip: Trip): string {
  const route = [trip.startLabel, trip.endLabel].filter(Boolean).join(' → ');
  return route || (trip.purpose === 'business' ? 'Business trip' : 'Personal trip');
}

export function TripRow({ trip, settings, deductionMinor }: { trip: Trip; settings: Settings; deductionMinor: number }) {
  const business = trip.purpose === 'business';
  return (
    <ListRow
      icon={business ? 'briefcase-outline' : 'home-outline'}
      iconTone={business ? 'primary' : 'neutral'}
      title={tripTitle(trip)}
      subtitle={`${formatDate(trip.date)} · ${business ? 'Business' : 'Personal'}${trip.source === 'gps' ? ' · GPS' : ''}`}
      value={formatDistance(trip.distanceM, settings.distanceUnit)}
      valueCaption={business ? formatMoney(deductionMinor, settings.currency) : undefined}
      onPress={() => router.push({ pathname: '/trip/[id]', params: { id: String(trip.id) } })}
      testID={`trip-row-${trip.id}`}
    />
  );
}

export function ReceiptRow({ receipt }: { receipt: Receipt }) {
  return (
    <ListRow
      icon={CATEGORY_ICON[receipt.category]}
      iconTone="tertiary"
      leading={receipt.imageUri ? <Image source={{ uri: receipt.imageUri }} style={styles.thumb} accessibilityIgnoresInvertColors /> : undefined}
      title={receipt.merchant || 'Unnamed receipt'}
      subtitle={`${formatDate(receipt.date)} · ${CATEGORY_LABEL[receipt.category]}`}
      badge={receipt.needsReview ? 'Review' : undefined}
      value={formatMoney(receipt.amountMinor, receipt.currency)}
      onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: String(receipt.id) } })}
      testID={`receipt-row-${receipt.id}`}
    />
  );
}

const styles = StyleSheet.create({
  thumb: { width: 40, height: 40, borderRadius: radius.md },
});
