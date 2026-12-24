import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdBanner } from '@/ads/sdk';
import {
  CATEGORY_LABEL,
  computeTripDeductions,
  effectiveSchedule,
  formatDistance,
  formatMoney,
  formatMonthYear,
  rangeFor,
  RECEIPT_CATEGORIES,
  summarise,
  taxYearLabel,
  taxYearOf,
  todayIso,
  unitLabel,
  type PeriodKind,
} from '@/domain';
import { CATEGORY_ICON, mergeEntries, ReceiptRow, TripRow } from '@/features/activity';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  IconButton,
  ListRow,
  Screen,
  SectionHeader,
  Segmented,
  StatTile,
  Text,
  radius,
  space,
  useColors,
} from '@/ui';

export default function DashboardScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const [period, setPeriod] = useState<PeriodKind>('month');

  const today = todayIso();
  const schedule = useMemo(() => effectiveSchedule(settings), [settings]);
  const deductions = useMemo(() => computeTripDeductions(trips, schedule), [trips, schedule]);
  const summary = useMemo(
    () => summarise(trips, receipts, settings, rangeFor(period, today, settings), deductions),
    [trips, receipts, settings, period, today, deductions]
  );

  const yearLabel = taxYearLabel(taxYearOf(today, schedule.taxYearStart), schedule.taxYearStart);
  const periodLabel = period === 'month' ? formatMonthYear(today) : `Tax year ${yearLabel}`;
  const recent = useMemo(() => mergeEntries(trips, receipts).slice(0, 5), [trips, receipts]);
  const needsReview = useMemo(() => receipts.filter((receipt) => receipt.needsReview).length, [receipts]);
  const isEmpty = trips.length === 0 && receipts.length === 0;
  const topCategory = Math.max(1, ...RECEIPT_CATEGORIES.map((category) => summary.receiptsByCategory[category]));
  const money = (minor: number) => formatMoney(minor, settings.currency);

  return (
    <Screen
      title="MileSnap"
      subtitle={periodLabel}
      footer={<AdBanner />}
      headerRight={<IconButton icon="history" label="Open history" onPress={() => router.push('/history')} testID="open-history" />}>
      <Segmented
        label="Summary period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'This month' },
          { value: 'year', label: `Tax year ${yearLabel}` },
        ]}
      />

      <View style={[styles.hero, { backgroundColor: colors.heroBottom }]} accessible accessibilityRole="summary">
        <View style={[styles.heroGlow, { backgroundColor: colors.heroTop }]} />
        <Text variant="label" style={{ color: colors.onHeroMuted }}>
          Estimated tax savings
        </Text>
        <Text variant="display" tabular style={{ color: colors.onHero }} testID="hero-savings">
          {money(summary.estimatedSavingsMinor)}
        </Text>
        <Text variant="small" style={{ color: colors.onHeroMuted }}>
          {money(summary.deductibleTotalMinor)} in deductions at your {settings.taxRatePct}% tax rate
        </Text>
      </View>

      <View style={styles.tiles}>
        <StatTile
          icon="map-marker-distance"
          label={`Business ${unitLabel(settings.distanceUnit, 'long')}`}
          value={formatDistance(summary.businessDistanceM, settings.distanceUnit, false)}
          caption={`${summary.businessTripCount} ${summary.businessTripCount === 1 ? 'trip' : 'trips'}`}
        />
        <StatTile
          icon="cash-multiple"
          label="Deduction"
          value={money(summary.mileageDeductionMinor)}
          caption={`${formatDistance(summary.personalDistanceM, settings.distanceUnit)} personal`}
        />
      </View>
      <View style={styles.tiles}>
        <StatTile
          icon="receipt-text-outline"
          tone="tertiary"
          label="Receipt expenses"
          value={money(summary.receiptsTotalMinor)}
          caption={`${summary.receiptCount} ${summary.receiptCount === 1 ? 'receipt' : 'receipts'}`}
        />
      </View>

      {isEmpty ? (
        <Card>
          <EmptyState
            icon="rocket-launch-outline"
            title="Log your first trip or receipt"
            body="Every business mile and expense you record here adds to your deduction. It takes about ten seconds."
            actionLabel="Log a trip"
            onAction={() => router.push('/mileage')}
          />
        </Card>
      ) : null}

      {needsReview > 0 ? (
        <Card tone="tertiary" padded={false}>
          <ListRow
            icon="alert-circle-outline"
            iconTone="tertiary"
            title={`${needsReview} scanned ${needsReview === 1 ? 'receipt needs' : 'receipts need'} a quick check`}
            subtitle="Confirm the amounts the scanner read"
            onPress={() => router.push('/receipts')}
            chevron
          />
        </Card>
      ) : null}

      {summary.receiptsTotalMinor > 0 ? (
        <>
          <SectionHeader title="Expenses by category" />
          <Card style={styles.categories}>
            {RECEIPT_CATEGORIES.filter((category) => summary.receiptsByCategory[category] > 0).map((category) => (
              <View key={category} style={styles.categoryRow}>
                <MaterialCommunityIcons name={CATEGORY_ICON[category]} size={18} color={colors.tertiary} />
                <View style={styles.categoryBody}>
                  <View style={styles.categoryLine}>
                    <Text variant="small">{CATEGORY_LABEL[category]}</Text>
                    <Text variant="smallStrong" tabular>
                      {money(summary.receiptsByCategory[category])}
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: colors.surfaceVariant }]}>
                    <View
                      style={[
                        styles.bar,
                        {
                          backgroundColor: colors.tertiary,
                          width: `${Math.max(3, (summary.receiptsByCategory[category] / topCategory) * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            ))}
            {summary.receiptsByCategory.fuel > 0 ? (
              <Text variant="small" color="textMuted">
                Fuel is tracked but left out of the savings estimate: the mileage rate already covers it.
              </Text>
            ) : null}
            {summary.otherCurrencyReceiptCount > 0 ? (
              <Text variant="small" color="textMuted">
                {summary.otherCurrencyReceiptCount} receipt(s) in another currency are not included in these totals.
              </Text>
            ) : null}
          </Card>
        </>
      ) : null}

      {recent.length > 0 ? (
        <>
          <SectionHeader
            title="Recent activity"
            action={<Button label="View all" variant="text" compact block={false} onPress={() => router.push('/history')} />}
          />
          <Card padded={false}>
            {recent.map((entry, index) => (
              <Fragment key={entry.key}>
                {index > 0 ? <Divider inset={space.lg + 40 + space.md} /> : null}
                {entry.kind === 'trip' ? (
                  <TripRow trip={entry.trip} settings={settings} deductionMinor={deductions.get(entry.trip.id) ?? 0} />
                ) : (
                  <ReceiptRow receipt={entry.receipt} />
                )}
              </Fragment>
            ))}
          </Card>
        </>
      ) : null}

      <Button
        label="Export tax report"
        icon="file-export-outline"
        variant="tonal"
        onPress={() => router.push('/export')}
        testID="open-export"
      />
      <Text variant="small" color="textMuted" align="center">
        Estimates only, not tax advice. Check rates and eligibility with your accountant.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.xs, overflow: 'hidden' },
  heroGlow: { position: 'absolute', width: 260, height: 260, borderRadius: 130, top: -120, right: -70, opacity: 0.9 },
  tiles: { flexDirection: 'row', gap: space.md },
  categories: { gap: space.md },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  categoryBody: { flex: 1, gap: space.xs },
  categoryLine: { flexDirection: 'row', justifyContent: 'space-between' },
  barTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
});
