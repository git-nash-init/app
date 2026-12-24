import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, View } from 'react-native';

import { AdBanner } from '@/ads/sdk';
import {
  CATEGORY_LABEL,
  computeTripDeductions,
  effectiveSchedule,
  formatMoney,
  formatMonthYear,
  inRange,
  rangeFor,
  todayIso,
  type PeriodKind,
} from '@/domain';
import { mergeEntries, ReceiptRow, TripRow, type Entry } from '@/features/activity';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Chip, Divider, EmptyState, Field, IconButton, Segmented, Text, radius, space, useColors } from '@/ui';

type Kind = 'all' | 'trips' | 'receipts';
type Period = 'all' | PeriodKind;

function matches(entry: Entry, query: string): boolean {
  if (!query) return true;
  const haystack =
    entry.kind === 'trip'
      ? [entry.trip.startLabel, entry.trip.endLabel, entry.trip.notes, entry.trip.purpose]
      : [entry.receipt.merchant, entry.receipt.notes, CATEGORY_LABEL[entry.receipt.category]];
  return haystack.some((text) => text.toLowerCase().includes(query));
}

export default function HistoryScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [period, setPeriod] = useState<Period>('all');

  const deductions = useMemo(() => computeTripDeductions(trips, effectiveSchedule(settings)), [trips, settings]);

  const { sections, count, deductionMinor, receiptsMinor } = useMemo(() => {
    const query = search.trim().toLowerCase();
    const range = period === 'all' ? null : rangeFor(period, todayIso(), settings);
    const entries = mergeEntries(kind === 'receipts' ? [] : trips, kind === 'trips' ? [] : receipts).filter(
      (entry) => (!range || inRange(entry.date, range)) && matches(entry, query)
    );
    const byMonth = new Map<string, Entry[]>();
    let deduction = 0;
    let spent = 0;
    for (const entry of entries) {
      const key = entry.date.slice(0, 7);
      const bucket = byMonth.get(key);
      if (bucket) bucket.push(entry);
      else byMonth.set(key, [entry]);
      if (entry.kind === 'trip') deduction += deductions.get(entry.trip.id) ?? 0;
      else if (entry.receipt.currency === settings.currency) spent += entry.receipt.amountMinor;
    }
    return {
      sections: [...byMonth.values()].map((data) => ({ title: formatMonthYear(data[0].date), data })),
      count: entries.length,
      deductionMinor: deduction,
      receiptsMinor: spent,
    };
  }, [trips, receipts, kind, period, search, settings, deductions]);

  const hasAnything = trips.length + receipts.length > 0;

  const header = (
    <View style={styles.header}>
      <Field
        label="Search"
        value={search}
        onChangeText={setSearch}
        placeholder="Merchant, place or note"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        testID="history-search"
        right={
          search ? (
            <IconButton icon="close-circle" label="Clear search" onPress={() => setSearch('')} color={colors.textMuted} />
          ) : (
            <MaterialCommunityIcons name="magnify" size={22} color={colors.textMuted} />
          )
        }
      />
      <Segmented<Kind>
        label="Entry type"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'all', label: 'All' },
          { value: 'trips', label: 'Trips' },
          { value: 'receipts', label: 'Receipts' },
        ]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        <Chip label="All time" selected={period === 'all'} onPress={() => setPeriod('all')} />
        <Chip label="This month" selected={period === 'month'} onPress={() => setPeriod('month')} />
        <Chip label="This tax year" selected={period === 'year'} onPress={() => setPeriod('year')} />
      </ScrollView>
      {count > 0 ? (
        <Text variant="small" color="textMuted" testID="history-count">
          {count} {count === 1 ? 'entry' : 'entries'}
          {kind !== 'receipts' ? ` · ${formatMoney(deductionMinor, settings.currency)} mileage deduction` : ''}
          {kind !== 'trips' ? ` · ${formatMoney(receiptsMinor, settings.currency)} receipts` : ''}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <SectionList
        sections={sections}
        keyExtractor={(entry) => entry.key}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            icon={hasAnything ? 'text-search' : 'history'}
            title={hasAnything ? 'No matching entries' : 'Nothing logged yet'}
            body={
              hasAnything
                ? 'Try a different search, or widen the filters above.'
                : 'Trips and receipts you save appear here, newest first.'
            }
          />
        }
        renderSectionHeader={({ section }) => (
          <Text variant="label" color="textMuted" accessibilityRole="header" style={styles.sectionTitle}>
            {section.title}
          </Text>
        )}
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderColor: colors.outline },
                first ? styles.rowFirst : null,
                last ? styles.rowLast : null,
              ]}>
              {first ? null : <Divider inset={space.lg + 40 + space.md} />}
              {item.kind === 'trip' ? (
                <TripRow trip={item.trip} settings={settings} deductionMinor={deductions.get(item.trip.id) ?? 0} />
              ) : (
                <ReceiptRow receipt={item.receipt} />
              )}
            </View>
          );
        }}
      />
      <AdBanner />
    </View>
  );
}

const BORDER = StyleSheet.hairlineWidth * 2;

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxl, width: '100%', maxWidth: 640 + space.lg * 2, alignSelf: 'center' },
  header: { gap: space.md, paddingBottom: space.xs },
  chipScroll: { marginHorizontal: -space.lg, flexGrow: 0 },
  chips: { paddingHorizontal: space.lg, gap: space.sm, paddingVertical: 6 },
  sectionTitle: { marginTop: space.lg, marginBottom: space.sm },
  row: { borderLeftWidth: BORDER, borderRightWidth: BORDER, overflow: 'hidden' },
  rowFirst: { borderTopWidth: BORDER, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomWidth: BORDER, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
});
