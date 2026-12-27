import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { amountText, checkLoan, currencySymbol, isoToDate, suggestPeople, todayIso, toIsoDate, type IsoDate, type Loan, type LoanDirection } from '@/domain';
import { leave, leaveAfterConfirm } from '@/features/navigation';
import { RepaymentNotice } from '@/features/notifications';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Chip, DateField, EmptyState, Field, FlowScreen, Segmented, Text, celebrate, confirm, haptic, notify, space, toast } from '@/ui';

/** A month from the given day: a starting point that the user then changes. */
function monthAfter(date: IsoDate): IsoDate {
  const day = isoToDate(date);
  day.setDate(day.getDate() + 30);
  return toIsoDate(day);
}

function LoanForm({ loan }: { loan: Loan | null }) {
  const home = useSettingsStore((state) => state.settings.currency);
  const loans = useDataStore((state) => state.loans);
  const all = useDataStore((state) => state.loanPayments);
  const payments = all.filter((payment) => payment.loanId === loan?.id);
  const currency = loan?.currency ?? home;
  const [initial] = useState(() => ({
    direction: loan?.direction ?? ('lent' as LoanDirection),
    amount: amountText(loan?.amountMinor),
    person: loan?.person ?? '',
    date: loan?.date ?? todayIso(),
    dueDate: loan?.dueDate ?? null,
    notes: loan?.notes ?? '',
  }));
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const patch = (next: Partial<typeof initial>) => setValues((current) => ({ ...current, ...next }));
  const checked = checkLoan(values, payments, currency);
  const dirty = Object.keys(initial).some((key) => values[key as keyof typeof initial] !== initial[key as keyof typeof initial]);
  const people = suggestPeople(loans, values.person);
  const lent = values.direction === 'lent';

  const save = async () => {
    setSubmitted(true);
    if (checked.amount || checked.person || checked.date) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      const input = {
        direction: values.direction,
        person: values.person.trim(),
        amountMinor: checked.minor,
        currency,
        date: values.date,
        dueDate: values.dueDate,
        notes: values.notes.trim(),
      };
      if (loan) await useDataStore.getState().edit('loans', loan.id, input);
      else await useDataStore.getState().add('loans', input);
      leave();
      celebrate(loan ? 'Entry updated.' : lent ? 'Noted. They owe you.' : 'Noted. You owe them.');
    } catch {
      notify('Could not save', 'The entry was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!loan) return;
    const ok = await confirm({
      title: 'Delete this entry?',
      message: payments.length > 0 ? 'Its repayments are deleted as well. This cannot be undone.' : 'This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      // Past the entry's own page, which has nothing left to show.
      router.dismissTo('/loans');
      await useDataStore.getState().remove('loans', loan.id);
      toast('Entry deleted');
    } catch {
      notify('Could not delete', 'The entry was not deleted. Please try again.');
    }
  };

  return (
    <FlowScreen
      title={loan ? 'Edit entry' : 'Money owed'}
      backIcon="close"
      onBack={() => leaveAfterConfirm(dirty, loan ? 'Discard your changes?' : 'Discard this entry?', 'What you have entered will not be saved.')}
      primary={{ label: loan ? 'Save changes' : 'Save entry', icon: 'check-bold', onPress: () => save().catch(() => undefined), loading: saving, testID: 'loan-save' }}
      secondary={loan ? { label: 'Delete entry', icon: 'trash-can-outline', variant: 'danger', onPress: () => remove().catch(() => undefined), testID: 'loan-delete' } : undefined}>
      <Segmented<LoanDirection>
        label="Who lent the money"
        value={values.direction}
        onChange={(direction) => patch({ direction })}
        options={[
          { value: 'lent', label: 'I lent it', testID: 'loan-lent' },
          { value: 'borrowed', label: 'I borrowed it', testID: 'loan-borrowed' },
        ]}
      />
      <Field
        large
        label="Amount"
        value={values.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        placeholder="0.00"
        prefix={currencySymbol(currency)}
        autoFocus={!loan}
        error={submitted ? checked.amount : null}
        testID="loan-amount"
      />
      <Field
        name
        label={lent ? 'Lent to' : 'Borrowed from'}
        value={values.person}
        onChangeText={(person) => patch({ person })}
        placeholder="Name"
        maxLength={60}
        error={submitted ? checked.person : null}
        testID="loan-person"
      />
      {people.length > 0 ? (
        <View style={styles.wrap}>
          {people.map((person) => (
            <Chip key={person} label={person} icon="account" onPress={() => patch({ person })} testID={`person-${person}`} />
          ))}
        </View>
      ) : null}
      <DateField label={lent ? 'Lent on' : 'Borrowed on'} value={values.date} onChange={(date) => patch({ date })} />
      {values.dueDate === null ? (
        <Button label="Set a day to pay it back" icon="calendar-plus" variant="outlined" onPress={() => patch({ dueDate: monthAfter(values.date) })} testID="loan-set-due" />
      ) : (
        <>
          <DateField label="To be paid back by" value={values.dueDate} onChange={(dueDate) => patch({ dueDate })} future />
          <View style={styles.wrap}>
            <Chip label="No fixed day" icon="close" onPress={() => patch({ dueDate: null })} testID="loan-clear-due" />
          </View>
          {values.dueDate > todayIso() ? <RepaymentNotice /> : null}
        </>
      )}
      {submitted && checked.date ? (
        <Text variant="smallStrong" color="danger" accessibilityLiveRegion="polite">
          {checked.date}
        </Text>
      ) : null}
      <Field label="Notes (optional)" value={values.notes} onChangeText={(notes) => patch({ notes })} placeholder="What it was for" maxLength={200} multiline testID="loan-notes" />
    </FlowScreen>
  );
}

export default function LoanFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const loan = useDataStore((state) => state.loans.find((candidate) => candidate.id === Number(id)));
  if (id && !loan) {
    return (
      <FlowScreen title="Money owed">
        <EmptyState scene="wrong" title="Entry not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  return <LoanForm key={id ?? 'new'} loan={loan ?? null} />;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
