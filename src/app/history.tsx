import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdBanner } from '@/ads/sdk';
import {
  CATEGORY_LABEL,
  formatMoney,
  formatMonthYear,
  inRange,
  mergeEntries,
  rangeFor,
  todayIso,
  type Entry,
  type PeriodKind,
} from '@/domain';
import { ReceiptRow, TripRow } from '@/features/activity';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useLog, useWorth } from '@/store/useLog';
import {
  Chip,
  Divider,
  EmptyState,
  Field,
  IconButton,
  MAX_WIDTH,
  ROW_INSET,
  Segmented,
  Text,
  TopBar,
  space,
  useColors,
} from '@/ui';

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
  const insets = useSafeAreaInsets();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const [search, setSearch] = useState('');
  // Typing stays instant; the list catches up a moment later.
  const query = useDeferredValue(search.trim().toLowerCase());
  const [kind, setKind] = useState<Kind>('all');
  const [period, setPeriod] = useState<Period>('all');

  const deductions = useWorth(useLog()).trips;
  const actual = settings.rateMode === 'actual';

  const { sections, count, deductionMinor, receiptsMinor } = useMemo(() => {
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
  }, [trips, receipts, kind, period, query, settings, deductions]);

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
            <IconButton icon="close" label="Clear search" onPress={() => setSearch('')} />
          ) : (
            <MaterialCommunityIcons name="magnify" size={22} color={colors.text} />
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
          {kind !== 'receipts' && !actual ? `, ${formatMoney(deductionMinor, settings.currency)} mileage deduction` : ''}
          {kind !== 'trips' ? `, ${formatMoney(receiptsMinor, settings.currency)} spent` : ''}
        </Text>
      ) : null}
    </View>
  );

  const { currency, distanceUnit } = settings;
  const renderItem = useCallback(
    ({ item, index }: { item: Entry; index: number }) => (
      <View style={{ backgroundColor: colors.surface }}>
        {index === 0 ? null : <Divider inset={ROW_INSET} />}
        {item.kind === 'trip' ? (
          <TripRow trip={item.trip} unit={distanceUnit} currency={currency} deductionMinor={actual ? undefined : (deductions.get(item.trip.id) ?? 0)} />
        ) : (
          <ReceiptRow receipt={item.receipt} />
        )}
      </View>
    ),
    [colors.surface, currency, distanceUnit, deductions, actual]
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <TopBar title="History" />
      <SectionList
        sections={sections}
        keyExtractor={(entry) => entry.key}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={7}
        contentContainerStyle={styles.content}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            title={hasAnything ? 'Nothing matches' : 'Nothing logged yet'}
            body={hasAnything ? 'Try a different search, or widen the filters above.' : 'Trips and receipts you save appear here, newest first.'}
          />
        }
        renderSectionHeader={({ section }) => (
          <Text variant="title" accessibilityRole="header" style={styles.sectionTitle}>
            {section.title}
          </Text>
        )}
        renderItem={renderItem}
      />
      {/* The banner has its own row under the list, so it never covers an entry. */}
      <View style={{ paddingBottom: insets.bottom }}>
        <AdBanner />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingBottom: space.xxl, width: '100%', maxWidth: MAX_WIDTH + space.md * 2, alignSelf: 'center' },
  header: { gap: space.sm, paddingBottom: space.xxs, paddingTop: space.xs },
  chipScroll: { marginHorizontal: -space.md, flexGrow: 0 },
  chips: { paddingHorizontal: space.md, gap: space.xs },
  sectionTitle: { marginTop: space.xl, marginBottom: space.xs },
});
