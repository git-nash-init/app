import { router } from 'expo-router';
import { memo } from 'react';
import { Image, StyleSheet } from 'react-native';

import {
  CATEGORY_LABEL,
  formatDate,
  formatDistance,
  formatMoney,
  type CurrencyCode,
  type DistanceUnit,
  type LoanDirection,
  type Receipt,
  type ReceiptCategory,
  type Trip,
  type VehicleKind,
} from '@/domain';
import { receiptThumbnail } from '@/services/images';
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
  fuel: 'gas-station',
  upkeep: 'car-wrench',
  tolls: 'parking',
  meals: 'silverware-fork-knife',
  tools: 'hammer-wrench',
  supplies: 'package-variant-closed',
  software: 'laptop',
  other: 'dots-horizontal',
};

/** Out of the wallet, or into it. */
export const LOAN_ICON: Record<LoanDirection, IconName> = { lent: 'arrow-top-right', borrowed: 'arrow-bottom-left' };

export const VEHICLE_ICON: Record<VehicleKind, IconName> = {
  car: 'car',
  motorbike: 'moped',
  van: 'van-utility',
  bicycle: 'bicycle',
};

export function tripTitle(trip: Trip): string {
  const route = [trip.startLabel, trip.endLabel].filter(Boolean).join(' → ');
  return route || (trip.purpose === 'business' ? 'Business trip' : 'Personal trip');
}

export interface TripRowProps {
  trip: Trip;
  unit: DistanceUnit;
  currency: CurrencyCode;
  /** Undefined when trips are not worth a sum each, as with actual costs. */
  deductionMinor: number | undefined;
}

// Memoised with plain props: scrolling and typing in the search box no longer redraw every row.
export const TripRow = memo(function TripRow({ trip, unit, currency, deductionMinor }: TripRowProps) {
  const business = trip.purpose === 'business';
  return (
    <ListRow
      icon={business ? 'briefcase' : 'home'}
      iconTone={business ? 'paint' : 'neutral'}
      title={tripTitle(trip)}
      subtitle={`${formatDate(trip.date)}, ${business ? 'Business' : 'Personal'}${trip.source === 'gps' ? ', by GPS' : ''}`}
      value={formatDistance(trip.distanceM, unit)}
      valueCaption={business && deductionMinor !== undefined ? formatMoney(deductionMinor, currency) : undefined}
      onPress={() => router.push({ pathname: '/trip/[id]', params: { id: String(trip.id) } })}
      testID={`trip-row-${trip.id}`}
    />
  );
});

export const ReceiptRow = memo(function ReceiptRow({ receipt }: { receipt: Receipt }) {
  return (
    <ListRow
      icon={CATEGORY_ICON[receipt.category]}
      iconTone="neutral"
      leading={
        receipt.imageFile ? (
          <Image source={{ uri: receiptThumbnail(receipt.imageFile) }} resizeMethod="resize" style={styles.thumb} accessibilityIgnoresInvertColors />
        ) : undefined
      }
      title={receipt.merchant || 'Unnamed receipt'}
      subtitle={`${formatDate(receipt.date)}, ${CATEGORY_LABEL[receipt.category]}`}
      badge={receipt.needsReview ? 'Check' : undefined}
      value={formatMoney(receipt.amountMinor, receipt.currency)}
      onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: String(receipt.id) } })}
      testID={`receipt-row-${receipt.id}`}
    />
  );
});

const styles = StyleSheet.create({
  thumb: { width: 44, height: 44, borderRadius: radius.cut },
});
