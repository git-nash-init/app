import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdBanner } from '@/ads/sdk';
import {
  CATEGORY_LABEL,
  costsAdvice,
  earningsOf,
  formatDistance,
  formatMoney,
  formatMonthYear,
  mergeEntries,
  metresToUnit,
  loanStates,
  loanTotals,
  nextMilestone,
  numberText,
  rangeFor,
  RECEIPT_CATEGORIES,
  REGIONS,
  summarise,
  taxYearLabel,
  taxYearOf,
  todayIso,
  type PeriodKind,
  otherCurrencyReceipts,
  vehicleCostsFor,
} from '@/domain';
import { CATEGORY_ICON, ReceiptRow, TripRow } from '@/features/activity';
import { openTripForm } from '@/features/entry';
import { RoadHero } from '@/features/RoadHero';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useLog, useWorth } from '@/store/useLog';
import { Button, Card, Divider, EmptyState, IconButton, ListRow, ROW_INSET, Screen, SectionHeader, Segmented, Stat, Text, space, useColors } from '@/ui';

export default function DashboardScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const log = useLog();
  const worth = useWorth(log);
  const { trips, receipts } = log;
  const income = useDataStore((state) => state.income);
  const loans = useDataStore((state) => state.loans);
  const repayments = useDataStore((state) => state.loanPayments);
  const [period, setPeriod] = useState<PeriodKind>('month');

  const today = todayIso();
  const { taxYearStart } = REGIONS[settings.region];
  const actual = settings.rateMode === 'actual';
  const summary = useMemo(
    () => summarise(log, settings, rangeFor(period, today, settings), worth),
    [log, settings, period, today, worth]
  );
  const earnings = useMemo(
    () => earningsOf(income, summary.deductibleTotalMinor, settings, rangeFor(period, today, settings)),
    [income, summary, settings, period, today]
  );
  const owed = useMemo(() => loanTotals(loanStates(loans, repayments, today), settings.currency), [loans, repayments, today, settings.currency]);
  const advice = useMemo(
    () => (actual ? costsAdvice(vehicleCostsFor(log, taxYearStart, today, settings.currency)) : null),
    [actual, log, taxYearStart, today, settings.currency]
  );

  const unit = settings.distanceUnit;
  const yearLabel = taxYearLabel(taxYearOf(today, taxYearStart), taxYearStart);
  const recent = useMemo(() => mergeEntries(trips, receipts).slice(0, 5), [trips, receipts]);
  const needsReview = useMemo(() => receipts.filter((receipt) => receipt.needsReview).length, [receipts]);
  const isEmpty = trips.length === 0 && receipts.length === 0;
  const topCategory = Math.max(1, ...RECEIPT_CATEGORIES.map((category) => summary.receiptsByCategory[category]));
  const money = (minor: number) => formatMoney(minor, settings.currency);
  const shortMoney = (minor: number) => formatMoney(minor, settings.currency, { short: true });
  const milestone = nextMilestone(metresToUnit(summary.businessDistanceM, unit));

  return (
    <Screen
      title={period === 'month' ? formatMonthYear(today) : `Tax year ${yearLabel}`}
      hero={
        <RoadHero
          amount={money(summary.estimatedSavingsMinor)}
          caption={`${money(summary.deductibleTotalMinor)} deducted, at your ${numberText(settings.taxRatePct)}% tax rate`}
          progress={milestone.progress}
          marker={`${milestone.target.toLocaleString('en-US')} ${unit}`}
        />
      }
      footer={<AdBanner />}
      headerRight={<IconButton icon="history" tone="surface" label="Open history" onPress={() => router.push('/history')} testID="open-history" />}>
      <View style={styles.actions}>
        <Button label="Log a trip" icon="road-variant" onPress={() => openTripForm()} testID="quick-trip" style={styles.flex} />
        <Button label="Receipt" icon="camera" variant="dark" onPress={() => router.navigate('/receipts')} testID="quick-receipt" style={styles.flex} />
      </View>

      <Segmented
        label="Summary period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'This month', testID: 'summary-month' },
          { value: 'year', label: `Tax year ${yearLabel}`, testID: 'summary-year' },
        ]}
      />
      <Card style={styles.stats}>
        <Stat
          label="for work"
          value={formatDistance(summary.businessDistanceM, unit)}
          caption={`${summary.businessTripCount} ${summary.businessTripCount === 1 ? 'trip' : 'trips'}`}
        />
        <Stat
          label={actual ? 'vehicle costs' : 'deducted'}
          value={shortMoney(summary.mileageDeductionMinor)}
          caption={actual ? `of ${shortMoney(summary.vehicleCostsMinor)}` : undefined}
        />
        <Stat label="spent" value={shortMoney(summary.receiptsTotalMinor)} caption={`${summary.receiptCount} ${summary.receiptCount === 1 ? 'receipt' : 'receipts'}`} />
      </Card>

      {needsReview > 0 ? (
        <Card tone="surface" padded={false}>
          <ListRow
            icon="alert"
            title={`${needsReview} scanned ${needsReview === 1 ? 'receipt needs' : 'receipts need'} a check`}
            subtitle="Confirm the amounts the scanner read"
            onPress={() => router.navigate('/receipts')}
            chevron
          />
        </Card>
      ) : null}

      {advice && !isEmpty ? (
        <Card tone="surface" padded={false}>
          <ListRow icon="speedometer" title="Check your work share" subtitle={advice} wrap onPress={() => router.push('/vehicles')} chevron testID="work-share-advice" />
        </Card>
      ) : null}

      {isEmpty ? (
        <Card padded={false}>
          <EmptyState title="The road starts here" body="Log a business trip or a receipt and watch your savings add up." />
        </Card>
      ) : null}

      <Card tone="surface" padded={false}>
        <ListRow
          icon="cash-multiple"
          title={earnings.count > 0 ? `${money(earnings.incomeMinor)} earned` : 'Income and tax'}
          subtitle={earnings.count > 0 ? `Set aside about ${money(earnings.setAsideMinor)} for tax` : 'See what to set aside for tax'}
          onPress={() => router.push('/income')}
          chevron
          testID="open-income"
        />
        <Divider inset={ROW_INSET} />
        <ListRow
          icon="hand-coin"
          title="Money owed"
          subtitle={
            [owed.toGetMinor > 0 ? `Get back ${shortMoney(owed.toGetMinor)}` : '', owed.toPayMinor > 0 ? `Pay ${shortMoney(owed.toPayMinor)}` : '']
              .filter(Boolean)
              .join(' · ') || (settings.region === 'IN' ? 'Udhaar you gave and took' : 'What you lent and borrowed')
          }
          badge={owed.overdue > 0 ? `${owed.overdue} overdue` : owed.dueToday > 0 ? `${owed.dueToday} due today` : undefined}
          onPress={() => router.push('/loans')}
          chevron
          testID="open-loans"
        />
        <Divider inset={ROW_INSET} />
        <ListRow icon="chart-bar" title="Year by month" subtitle="This year against last year" onPress={() => router.push('/year')} chevron testID="open-year" />
      </Card>

      {recent.length > 0 ? (
        <>
          <SectionHeader title="Latest" action={<Button label="See all" variant="text" compact trailingIcon="arrow-right" block={false} onPress={() => router.push('/history')} />} />
          <Card padded={false}>
            {recent.map((entry, index) => (
              <Fragment key={entry.key}>
                {index > 0 ? <Divider inset={ROW_INSET} /> : null}
                {entry.kind === 'trip' ? (
                  <TripRow trip={entry.trip} unit={unit} currency={settings.currency} deductionMinor={actual ? undefined : (worth.trips.get(entry.trip.id) ?? 0)} />
                ) : (
                  <ReceiptRow receipt={entry.receipt} />
                )}
              </Fragment>
            ))}
          </Card>
        </>
      ) : null}

      {summary.receiptsTotalMinor > 0 ? (
        <>
          <SectionHeader title="Where the money went" />
          <Card style={styles.categories}>
            {RECEIPT_CATEGORIES.filter((category) => summary.receiptsByCategory[category] > 0).map((category) => (
              <View key={category} style={styles.categoryRow}>
                <MaterialCommunityIcons name={CATEGORY_ICON[category]} size={22} color={colors.text} />
                <View style={styles.categoryBody}>
                  <View style={styles.categoryLine}>
                    <Text variant="small">{CATEGORY_LABEL[category]}</Text>
                    <Text variant="smallStrong" tabular>
                      {money(summary.receiptsByCategory[category])}
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: colors.surfaceStrong }]}>
                    <View style={[styles.bar, { backgroundColor: colors.amber, width: `${Math.max(3, (summary.receiptsByCategory[category] / topCategory) * 100)}%` }]} />
                  </View>
                </View>
              </View>
            ))}
            {summary.vehicleCostsMinor > 0 ? (
              <Text variant="small" color="textMuted">
                {actual
                  ? 'Only the work share of fuel and vehicle upkeep counts towards the savings estimate.'
                  : 'Fuel and vehicle upkeep are left out of the savings estimate, because the mileage rate already covers them.'}
              </Text>
            ) : null}
            {summary.otherCurrencyReceiptCount > 0 ? (
              <Text variant="small" color="textMuted">
                {otherCurrencyReceipts(summary.otherCurrencyReceiptCount)} not included in these totals.
              </Text>
            ) : null}
          </Card>
        </>
      ) : null}

      <Button label="Make a tax report" icon="file-document" variant="outlined" onPress={() => router.push('/export')} testID="open-export" style={styles.report} />
      <Text variant="small" color="textMuted">
        Estimates only, not tax advice. Check rates and eligibility with your accountant.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.xs },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', gap: space.sm },
  categories: { gap: space.md },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  categoryBody: { flex: 1, gap: 6 },
  categoryLine: { flexDirection: 'row', justifyContent: 'space-between' },
  barTrack: { height: 8 },
  bar: { height: 8 },
  report: { marginTop: space.sm },
});
