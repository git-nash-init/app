import { router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  earningsOf,
  formatDate,
  formatMoney,
  formatMonthYear,
  inRange,
  numberText,
  rangeFor,
  REGIONS,
  summarise,
  taxYearLabel,
  taxYearOf,
  todayIso,
  type PeriodKind,
} from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useLog, useWorth } from '@/store/useLog';
import { Button, Card, Divider, EmptyState, FlowScreen, Line, ListRow, ROW_INSET, SectionHeader, Segmented, Sign, Text, space } from '@/ui';

const PAGE = 40;

/** What was earned, what is left after deductions, and a rough amount to keep for tax. */
export default function IncomeScreen() {
  const settings = useSettingsStore((state) => state.settings);
  const income = useDataStore((state) => state.income);
  const clients = useDataStore((state) => state.clients);
  const log = useLog();
  const worth = useWorth(log);
  const [period, setPeriod] = useState<PeriodKind>('year');
  const [limit, setLimit] = useState(PAGE);

  const today = todayIso();
  const start = REGIONS[settings.region].taxYearStart;
  const range = rangeFor(period, today, settings);
  const yearLabel = taxYearLabel(taxYearOf(today, start), start);
  const earnings = useMemo(
    () => earningsOf(income, summarise(log, settings, range, worth).deductibleTotalMinor, settings, range),
    // The range is made anew on every render; its two dates are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [income, log, settings, worth, range.from, range.to]
  );
  const shown = income.filter((entry) => inRange(entry.date, range));
  const money = (minor: number) => formatMoney(minor, settings.currency);

  return (
    <FlowScreen title="Income" primary={{ label: 'Add income', icon: 'plus', onPress: () => router.push('/income/new'), testID: 'add-income' }}>
      <Segmented<PeriodKind>
        label="Income period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'This month', testID: 'income-month' },
          { value: 'year', label: `Tax year ${yearLabel}`, testID: 'income-year' },
        ]}
      />
      {earnings.count > 0 ? (
        <>
          <Sign tone="warning" accessible>
            <Text variant="bodyStrong" color="onPrimary">
              Set aside for tax, about
            </Text>
            <Text variant="display" color="onPrimary" tabular numberOfLines={1} adjustsFontSizeToFit testID="set-aside">
              {money(earnings.setAsideMinor)}
            </Text>
            <Text variant="small" color="onPrimary">
              {numberText(settings.taxRatePct)}% of your profit. The rate is in Settings.
            </Text>
          </Sign>
          <Card style={{ gap: space.sm }}>
            <Line label={`Earned (${earnings.count})`} value={money(earnings.incomeMinor)} testID="income-total" />
            <Line label="Less deductions" value={money(-earnings.deductionsMinor)} />
            <Divider />
            <Line label={earnings.profitMinor < 0 ? 'Loss' : 'Profit'} value={money(earnings.profitMinor)} strong testID="income-profit" />
          </Card>
          <Text variant="small" color="textMuted">
            A rough guide, not a tax bill. It leaves out allowances, tax bands, other income and any tax already taken off.
            {settings.region === 'IN' ? ' If you pay tax on a fixed share of income (the presumptive scheme), deductions do not lower it, so keep more.' : ''}
          </Text>
        </>
      ) : null}
      <SectionHeader title={period === 'month' ? formatMonthYear(today) : `Tax year ${yearLabel}`} />
      <Card padded={false}>
        {shown.length === 0 ? (
          <EmptyState scene="city" title="No income yet" body="Add what clients or apps paid you. MileSnap takes off your deductions and shows roughly what to keep for tax." />
        ) : (
          shown.slice(0, limit).map((entry, index) => (
            <Fragment key={entry.id}>
              {index > 0 ? <Divider inset={ROW_INSET} /> : null}
              <ListRow
                icon="cash-multiple"
                title={entry.source || clients.find((client) => client.id === entry.clientId)?.name || 'Income'}
                subtitle={formatDate(entry.date)}
                value={formatMoney(entry.amountMinor, entry.currency)}
                onPress={() => router.push({ pathname: '/income/[id]', params: { id: String(entry.id) } })}
                testID={`income-row-${index}`}
              />
            </Fragment>
          ))
        )}
      </Card>
      {shown.length > limit ? <Button label="Show more" variant="outlined" onPress={() => setLimit(limit + PAGE)} /> : null}
      {earnings.otherCurrencyCount > 0 ? (
        <View>
          <Text variant="small" color="textMuted">
            Payments not in {settings.currency} are listed but not added up.
          </Text>
        </View>
      ) : null}
    </FlowScreen>
  );
}
