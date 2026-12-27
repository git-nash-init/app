import { router } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';

import { formatDate, formatMoney, loanStates, loanTotals, openLoans, todayIso, type LoanDirection, type LoanState } from '@/domain';
import { LOAN_ICON } from '@/features/activity';
import { RepaymentNotice } from '@/features/notifications';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Divider, EmptyState, FlowScreen, ListRow, ROW_INSET, SectionHeader, Segmented, Sign, Stat, Text, space } from '@/ui';

const PAGE = 40;

function LoanRow({ state, testID }: { state: LoanState; testID: string }) {
  const { loan, leftMinor, paidMinor, settled, overdue, dueToday } = state;
  const verb = loan.direction === 'lent' ? 'Lent' : 'Borrowed';
  const when = loan.dueDate && !settled ? `${verb} ${formatDate(loan.date, { year: false })}, due ${formatDate(loan.dueDate)}` : `${verb} ${formatDate(loan.date)}`;
  return (
    <ListRow
      icon={settled ? 'check-bold' : LOAN_ICON[loan.direction]}
      iconTone={!settled && loan.direction === 'lent' ? 'paint' : 'neutral'}
      title={loan.person}
      subtitle={!settled && paidMinor > 0 ? `${when}. ${formatMoney(paidMinor, loan.currency)} paid back` : when}
      badge={overdue ? 'Overdue' : dueToday ? 'Due today' : undefined}
      value={formatMoney(settled ? loan.amountMinor : leftMinor, loan.currency)}
      wrap
      onPress={() => router.push({ pathname: '/loans/[id]', params: { id: String(loan.id) } })}
      testID={testID}
    />
  );
}

/** Money lent to people and borrowed from them. Kept apart from everything about tax. */
export default function LoansScreen() {
  const { currency, region } = useSettingsStore((state) => state.settings);
  const loans = useDataStore((state) => state.loans);
  const payments = useDataStore((state) => state.loanPayments);
  const [filter, setFilter] = useState<LoanDirection | 'all'>('all');
  const [limit, setLimit] = useState(PAGE);
  const [paidLimit, setPaidLimit] = useState(5);

  const today = todayIso();
  const states = useMemo(() => loanStates(loans, payments, today), [loans, payments, today]);
  const totals = loanTotals(states, currency);
  const matching = states.filter((state) => filter === 'all' || state.loan.direction === filter);
  const open = openLoans(matching);
  const paid = matching.filter((state) => state.settled);

  return (
    <FlowScreen title="Money owed" primary={{ label: 'Add an entry', icon: 'plus', onPress: () => router.push('/loans/form'), testID: 'add-loan' }}>
      {loans.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            scene="home"
            title={region === 'IN' ? 'Your udhaar book' : 'Who owes whom?'}
            body="Note what you lent and what you borrowed, with a day to pay it back if you agreed one. Take off each repayment as it comes in."
          />
        </Card>
      ) : (
        <>
          <Sign tone="guide" accessible>
            <Text variant="bodyStrong" color="onMoney">
              You will get back
            </Text>
            <Text variant="display" color="onMoney" tabular numberOfLines={1} adjustsFontSizeToFit testID="loans-to-get">
              {formatMoney(totals.toGetMinor, currency)}
            </Text>
          </Sign>
          <Card style={{ flexDirection: 'row', gap: space.sm }}>
            <Stat label="you owe" value={formatMoney(totals.toPayMinor, currency)} />
            <Stat label="overdue" value={String(totals.overdue)} />
          </Card>
          <Segmented<LoanDirection | 'all'>
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', testID: 'loans-all' },
              { value: 'lent', label: 'I lent', testID: 'loans-lent' },
              { value: 'borrowed', label: 'I borrowed', testID: 'loans-borrowed' },
            ]}
          />
          <SectionHeader title="Still open" />
          <Card padded={false}>
            {open.length === 0 ? <EmptyState title="Nothing open" body="Everything here has been paid back." /> : null}
            {open.slice(0, limit).map((state, index) => (
              <Fragment key={state.loan.id}>
                {index > 0 ? <Divider inset={ROW_INSET} /> : null}
                <LoanRow state={state} testID={`loan-${state.loan.person}`} />
              </Fragment>
            ))}
          </Card>
          {open.length > limit ? <Button label="Show more" variant="outlined" onPress={() => setLimit(limit + PAGE)} /> : null}
          {open.some(({ loan }) => loan.dueDate !== null && loan.dueDate > today) ? <RepaymentNotice /> : null}
          {totals.otherCurrency > 0 ? (
            <Text variant="small" color="textMuted">
              Entries not in {currency} are listed but not added up.
            </Text>
          ) : null}
          {paid.length > 0 ? (
            <>
              <SectionHeader title={`Paid back (${paid.length})`} />
              <Card padded={false}>
                {paid.slice(0, paidLimit).map((state, index) => (
                  <Fragment key={state.loan.id}>
                    {index > 0 ? <Divider inset={ROW_INSET} /> : null}
                    <LoanRow state={state} testID={`paid-${state.loan.person}`} />
                  </Fragment>
                ))}
              </Card>
              {paid.length > paidLimit ? <Button label="Show more" variant="outlined" onPress={() => setPaidLimit(paidLimit + PAGE)} /> : null}
            </>
          ) : null}
        </>
      )}
      <Text variant="small" color="textMuted">
        A private note on this phone. Nobody is contacted, interest is not worked out, and none of it counts in your tax figures.
      </Text>
    </FlowScreen>
  );
}
