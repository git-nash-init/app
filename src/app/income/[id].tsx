import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { amountText, checkAmount, currencySymbol, todayIso, type Income } from '@/domain';
import { ClientPicker } from '@/features/EntryTags';
import { leave, leaveAfterConfirm } from '@/features/navigation';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { DateField, EmptyState, Field, FlowScreen, celebrate, confirm, haptic, notify, toast } from '@/ui';

/** Ten crore rupees: enough for a whole year in one entry. */
const MAX_INCOME = 100_000_000;

function IncomeForm({ income }: { income: Income | null }) {
  const home = useSettingsStore((state) => state.settings.currency);
  const currency = income?.currency ?? home;
  const [initial] = useState(() => ({
    amount: amountText(income?.amountMinor),
    source: income?.source ?? '',
    date: income?.date ?? todayIso(),
    clientId: income?.clientId ?? null,
    notes: income?.notes ?? '',
  }));
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const patch = (next: Partial<typeof initial>) => setValues((current) => ({ ...current, ...next }));
  const { minor, error } = checkAmount(values.amount, 'Enter what you were paid', MAX_INCOME);
  const dirty = Object.keys(initial).some((key) => values[key as keyof typeof initial] !== initial[key as keyof typeof initial]);

  const save = async () => {
    setSubmitted(true);
    if (error) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      const input = { date: values.date, source: values.source.trim(), amountMinor: minor, currency, clientId: values.clientId, notes: values.notes.trim() };
      if (income) await useDataStore.getState().edit('income', income.id, input);
      else await useDataStore.getState().add('income', input);
      leave();
      celebrate(income ? 'Income updated.' : 'Income added.');
    } catch {
      notify('Could not save', 'The income was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!income) return;
    const ok = await confirm({ title: 'Delete this income?', message: 'This cannot be undone.', confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    leave();
    await useDataStore.getState().remove('income', income.id);
    toast('Income deleted');
  };

  return (
    <FlowScreen
      title={income ? 'Edit income' : 'Add income'}
      backIcon="close"
      onBack={() => leaveAfterConfirm(dirty, income ? 'Discard your changes?' : 'Discard this income?', 'What you have entered will not be saved.')}
      primary={{ label: income ? 'Save changes' : 'Save income', icon: 'check-bold', onPress: () => save().catch(() => undefined), loading: saving, testID: 'income-save' }}
      secondary={
        income
          ? { label: 'Delete income', icon: 'trash-can-outline', variant: 'danger', onPress: () => remove().catch(() => undefined), testID: 'income-delete' }
          : undefined
      }>
      <Field
        large
        label="Amount"
        value={values.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        placeholder="0.00"
        prefix={currencySymbol(currency)}
        autoFocus={!income}
        error={submitted ? error : null}
        testID="income-amount"
      />
      <Field name label="From (optional)" value={values.source} onChangeText={(source) => patch({ source })} placeholder="Client, app or platform" maxLength={80} testID="income-source" />
      <ClientPicker value={values.clientId} onChange={(clientId) => patch({ clientId })} />
      <DateField label="Received on" value={values.date} onChange={(date) => patch({ date })} />
      <Field label="Notes (optional)" value={values.notes} onChangeText={(notes) => patch({ notes })} placeholder="Invoice number or job" maxLength={200} multiline testID="income-notes" />
    </FlowScreen>
  );
}

export default function IncomeEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const income = useDataStore((state) => state.income.find((candidate) => candidate.id === Number(id)));
  if (id !== 'new' && !income) {
    return (
      <FlowScreen title="Income">
        <EmptyState scene="wrong" title="Income not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  return <IncomeForm key={id} income={income ?? null} />;
}
