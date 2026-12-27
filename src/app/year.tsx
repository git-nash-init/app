import { Fragment, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  compareYears,
  currencySymbol,
  describeChange,
  formatDistance,
  formatMoney,
  metresToUnit,
  REGIONS,
  taxMonths,
  taxYearLabel,
  taxYearOf,
  todayIso,
  unitToMetres,
  type YearSeries,
} from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, Chip, Divider, EmptyState, FlowScreen, IconButton, SectionHeader, Text, YearChart, space } from '@/ui';

const shortNumber = (value: number) => (value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : String(Number(value.toFixed(1))));

/** A tax year month by month, next to the one before. */
export default function YearScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const [table, setTable] = useState(false);

  const today = todayIso();
  const start = REGIONS[settings.region].taxYearStart;
  const thisYear = taxYearOf(today, start);
  const [year, setYear] = useState(thisYear);
  const { distance, spending } = useMemo(() => compareYears({ trips, receipts }, settings, start, year, today), [trips, receipts, settings, start, year, today]);
  const unit = settings.distanceUnit;
  const label = taxYearLabel(year, start);
  const before = taxYearLabel(year - 1, start);
  const initial = year === thisYear ? Math.max(0, taxMonths(year, start).findIndex(({ range }) => today >= range.from && today < range.to)) : 0;

  const distances = (metres: number) => formatDistance(metres, unit);
  const money = (minor: number) => formatMoney(minor, settings.currency);

  const compared = (series: YearSeries) => {
    const change = describeChange(series);
    if (!change) return null;
    return `That is ${change} ${year === thisYear ? `at this point in ${before}` : `in ${before}`}.`;
  };

  /** `perUnit` turns the drawn numbers into the user's unit, so that the scale lands on round ones. */
  const chart = (title: string, series: YearSeries, format: (value: number) => string, toShown: (value: number) => number, fromShown: (value: number) => number, prefix: string, testID: string) => (
    <>
      <SectionHeader title={title} />
      <Card style={styles.card}>
        <View>
          <Text variant="headline" tabular numberOfLines={1} adjustsFontSizeToFit testID={`${testID}-total`}>
            {format(series.total)}
          </Text>
          {compared(series) ? (
            <Text variant="small" color="textMuted">
              {compared(series)}
            </Text>
          ) : null}
        </View>
        {table ? (
          <View>
            <View style={styles.row}>
              <Text variant="smallStrong" style={styles.month}>
                Month
              </Text>
              <Text variant="smallStrong" align="right" style={styles.flex}>
                {before}
              </Text>
              <Text variant="smallStrong" align="right" style={styles.flex}>
                {label}
              </Text>
            </View>
            {series.months.map((month) => (
              <Fragment key={month.label}>
                <Divider />
                <View style={styles.row}>
                  <Text variant="small" style={styles.month}>
                    {month.label}
                  </Text>
                  <Text variant="small" color="textMuted" align="right" tabular style={styles.flex}>
                    {format(month.previous)}
                  </Text>
                  <Text variant="smallStrong" align="right" tabular style={styles.flex}>
                    {format(month.current)}
                  </Text>
                </View>
              </Fragment>
            ))}
          </View>
        ) : (
          <YearChart
            key={year}
            months={series.months.map((month) => ({ ...month, current: toShown(month.current), previous: toShown(month.previous) }))}
            initial={initial}
            currentLabel={label}
            previousLabel={before}
            format={(value) => format(fromShown(value))}
            formatScale={(value) => prefix + shortNumber(value)}
            testID={testID}
          />
        )}
      </Card>
    </>
  );

  return (
    <FlowScreen title="Year by month">
      <View style={styles.stepper}>
        <IconButton icon="arrow-left" tone="surface" label="Earlier tax year" onPress={() => setYear(year - 1)} testID="year-prev" />
        <Text variant="title" align="center" style={styles.flex} testID="year-label">
          Tax year {label}
        </Text>
        <IconButton icon="arrow-right" tone="surface" label="Later tax year" onPress={() => setYear(year + 1)} disabled={year >= thisYear} testID="year-next" />
      </View>
      {trips.length === 0 && receipts.length === 0 ? (
        <Card padded={false}>
          <EmptyState scene="trips" title="Nothing to compare yet" body="Log trips and receipts, and each month appears here." />
        </Card>
      ) : (
        <>
          <View style={styles.wrap}>
            <Chip label="Show as a table" icon={table ? 'check-bold' : 'table'} selected={table} onPress={() => setTable(!table)} testID="year-table" />
          </View>
          {chart('Driven for work', distance, distances, (metres) => metresToUnit(metres, unit), (value) => unitToMetres(value, unit), '', 'chart-distance')}
          {chart('Spent on receipts', spending, money, (minor) => minor / 100, (value) => Math.round(value * 100), currencySymbol(settings.currency), 'chart-spending')}
          {start.day !== 1 ? (
            <Text variant="small" color="textMuted">
              Months run from the {start.day}th to the {start.day - 1}th, like the tax year.
            </Text>
          ) : null}
        </>
      )}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row' },
  card: { gap: space.md },
  row: { flexDirection: 'row', gap: space.sm, paddingVertical: space.xs },
  month: { width: 52 },
});
