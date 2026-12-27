import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { amountText, checkRepayment, currencySymbol, formatDate, formatMoney, loanStates, openWith, todayIso, type LoanPayment, type LoanState } from '@/domain';
import { leave, leaveAfterConfirm } from '@/features/navigation';
import { useDataStore } from '@/store/dataStore';
import { Button, Card, Chip, DateField, Divider, EmptyState, Field, FlowScreen, IconButton, Line, SectionHeader, Sign, Text, celebrate, confirm, haptic, notify, space, toast } from '@/ui';

function Balance({ state }: { state: LoanState }) {
  const { loan, leftMinor, settled, overdue, dueToday } = state;
  const money = (minor: number) => formatMoney(minor, loan.currency);
  const lent = loan.direction === 'lent';
  const tone = lent || settled ? 'guide' : 'warning';
  const ink = tone === 'guide' ? 'onMoney' : 'onPrimary';
  return (
    <Sign tone={tone} accessible accessibilityLiveRegion="polite">
      <Text variant="bodyStrong" color={ink}>
        {settled ? (lent ? `${loan.person} paid you back` : `You paid ${loan.person} back`) : lent ? `${loan.person} owes you` : `You owe ${loan.person}`}
      </Text>
      <Text variant="display" color={ink} tabular numberOfLines={1} adjustsFontSizeToFit testID="loan-left">
        {money(settled ? loan.amountMinor : leftMinor)}
      </Text>
      <Text variant="small" color={ink}>
        {settled ? 'All of it.' : overdue ? `Overdue since ${formatDate(loan.dueDate!)}.` : dueToday ? 'Due today.' : loan.dueDate ? `Due on ${formatDate(loan.dueDate)}.` : 'No day agreed to pay it back.'}
      </Text>
    </Sign>
  );
}

function LoanPage({ state, others }: { state: LoanState; others: { count: number; leftMinor: number } }) {
  const { loan, paidMinor, leftMinor, settled } = state;
  const all = useDataStore((store) => store.loanPayments);
  const payments = all.filter((payment) => payment.loanId === loan.id);
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayIso());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const money = (minor: number) => formatMoney(minor, loan.currency);

  const add = async () => {
    const checked = checkRepayment(text, date, state);
    if (checked.error) {
      setError(checked.error);
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      await useDataStore.getState().add('loanPayments', { loanId: loan.id, date, amountMinor: checked.minor });
      setText('');
      setError(null);
      if (checked.minor === leftMinor) celebrate('Paid back in full.');
      else toast('Repayment added');
    } catch {
      notify('Could not save', 'The repayment was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (payment: LoanPayment) => {
    const ok = await confirm({
      title: 'Delete this repayment?',
      message: `${money(payment.amountMinor)} on ${formatDate(payment.date)}. The amount is owed again.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) await useDataStore.getState().remove('loanPayments', payment.id);
  };

  return (
    <FlowScreen
      title={loan.person}
      onBack={() => leaveAfterConfirm(text.trim() !== '', 'Discard this repayment?', 'The amount you typed has not been added.')}
      primary={settled ? undefined : { label: 'Add repayment', icon: 'plus', onPress: () => add().catch(() => undefined), loading: saving, testID: 'repayment-add' }}
      secondary={{ label: 'Edit or delete', icon: 'pencil', variant: 'outlined', onPress: () => router.push({ pathname: '/loans/form', params: { id: String(loan.id) } }), testID: 'loan-edit' }}>
      <Balance state={state} />
      <Card style={{ gap: space.sm }}>
        <Line label={`${loan.direction === 'lent' ? 'Lent' : 'Borrowed'} on ${formatDate(loan.date)}`} value={money(loan.amountMinor)} />
        <Line label="Paid back" value={money(paidMinor)} testID="loan-paid" />
        <Divider />
        <Line label="Left" value={money(leftMinor)} strong />
      </Card>
      {others.count > 1 ? (
        <Text variant="small" color="textMuted">
          {loan.direction === 'lent' ? `${loan.person} owes you` : `You owe ${loan.person}`} {money(others.leftMinor)} in all, over {others.count} open entries.
        </Text>
      ) : null}
      {loan.notes ? <Text>{loan.notes}</Text> : null}

      {settled ? null : (
        <>
          <SectionHeader title="Repayment" />
          <Field
            large
            label="Paid back"
            value={text}
            onChangeText={(next) => {
              setText(next);
              setError(null);
            }}
            onSubmitEditing={() => add().catch(() => undefined)}
            keyboardType="decimal-pad"
            placeholder="0.00"
            prefix={currencySymbol(loan.currency)}
            error={error}
            testID="repayment-amount"
          />
          <View style={styles.wrap}>
            <Chip label={`All of it, ${money(leftMinor)}`} icon="check-all" onPress={() => setText(amountText(leftMinor))} testID="repayment-all" />
          </View>
          <DateField label="Paid on" value={date} onChange={setDate} />
        </>
      )}

      {payments.length > 0 ? (
        <>
          <SectionHeader title="Repayments so far" />
          <Card padded={false}>
            {payments.map((payment, index) => (
              <Fragment key={payment.id}>
                {index > 0 ? <Divider /> : null}
                <View style={styles.payment}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" tabular>
                      {money(payment.amountMinor)}
                    </Text>
                    <Text variant="small" color="textMuted">
                      {formatDate(payment.date)}
                    </Text>
                  </View>
                  <IconButton icon="trash-can-outline" label={`Delete repayment of ${money(payment.amountMinor)}`} onPress={() => remove(payment).catch(() => undefined)} />
                </View>
              </Fragment>
            ))}
          </Card>
        </>
      ) : null}
      {settled ? <Button label="Add another entry" icon="plus" variant="dark" onPress={() => router.replace('/loans/form')} /> : null}
    </FlowScreen>
  );
}

export default function LoanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loans = useDataStore((store) => store.loans);
  const payments = useDataStore((store) => store.loanPayments);
  const today = todayIso();
  const states = useMemo(() => loanStates(loans, payments, today), [loans, payments, today]);
  const state = states.find((candidate) => candidate.loan.id === Number(id));
  if (!state) {
    return (
      <FlowScreen title="Money owed">
        <EmptyState scene="wrong" title="Entry not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  return <LoanPage key={id} state={state} others={openWith(states, state.loan)} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  payment: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.md, paddingVertical: space.xs, gap: space.sm },
});
