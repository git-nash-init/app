import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { currencySymbol, numberText, parseRate, unitLabel, type Client } from '@/domain';
import { leave, leaveAfterConfirm } from '@/features/navigation';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, EmptyState, Field, FlowScreen, Text, confirm, haptic, notify, toast } from '@/ui';

function ClientForm({ client }: { client: Client | null }) {
  const { currency, distanceUnit } = useSettingsStore((state) => state.settings);
  const others = useDataStore((state) => state.clients).filter((other) => other.id !== client?.id);
  const [initial] = useState(() => ({ name: client?.name ?? '', rate: client?.rate != null ? numberText(client.rate) : '' }));
  const [name, setName] = useState(initial.name);
  const [rateText, setRateText] = useState(initial.rate);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const perUnit = unitLabel(distanceUnit, 'long').replace(/s$/, '');
  const rate = rateText.trim() === '' ? null : parseRate(rateText);
  const rateError = rateText.trim() !== '' && rate === null ? `Enter an amount per ${perUnit}` : null;
  const nameError = !name.trim()
    ? 'Enter a name'
    : others.some((other) => other.name.toLowerCase() === name.trim().toLowerCase())
      ? 'You already have a client with this name'
      : null;
  const dirty = name !== initial.name || rateText !== initial.rate;

  const save = async (retired = false) => {
    setSubmitted(true);
    if (nameError || rateError) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      const input = { name: name.trim(), rate, retired };
      if (client) await useDataStore.getState().edit('clients', client.id, input);
      else await useDataStore.getState().add('clients', input);
      leave();
      toast(client ? 'Client updated' : `${input.name} added`);
    } catch {
      notify('Could not save', 'The client was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!client) return;
    const { trips, receipts, savedTrips, income } = useDataStore.getState();
    const used = [...trips, ...receipts, ...savedTrips, ...income].filter((entry) => entry.clientId === client.id).length;
    if (used > 0) {
      const ok = await confirm({
        title: `Stop using ${client.name}?`,
        message: `They are no longer offered for new entries. The ${used} ${used === 1 ? 'entry' : 'entries'} for them stay in your log, and you can still make their report.`,
        confirmLabel: 'Stop using',
      });
      if (ok) await save(true);
      return;
    }
    const ok = await confirm({ title: `Delete ${client.name}?`, message: 'This cannot be undone.', confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    leave();
    await useDataStore.getState().remove('clients', client.id);
    toast('Client deleted');
  };

  return (
    <FlowScreen
      title={client ? client.name : 'Add a client or job'}
      backIcon="close"
      onBack={() => leaveAfterConfirm(dirty, 'Discard your changes?', 'What you have entered will not be saved.')}
      primary={{
        label: client?.retired ? 'Use again' : client ? 'Save changes' : 'Add client',
        icon: 'check-bold',
        onPress: () => save().catch(() => undefined),
        loading: saving,
        testID: 'client-save',
      }}
      secondary={
        client && !client.retired
          ? { label: 'Remove client', icon: 'trash-can-outline', variant: 'danger', onPress: () => remove().catch(() => undefined), testID: 'client-remove' }
          : undefined
      }>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Client or job" maxLength={60} autoCapitalize="words" autoFocus={!client} error={submitted ? nameError : null} testID="client-name" />
      <Field
        label={`What they pay per ${perUnit} (optional)`}
        value={rateText}
        onChangeText={setRateText}
        keyboardType="decimal-pad"
        prefix={currencySymbol(currency)}
        placeholder="0"
        error={submitted ? rateError : null}
        helper="Used in their report only. Your own deduction does not change."
        testID="client-rate"
      />
      <Text variant="small" color="textMuted">
        If they pay per {perUnit}, their report leaves out fuel receipts, because the rate covers fuel. Otherwise fuel is claimed like any other receipt.
      </Text>
      {client ? (
        <>
          <Button
            label={`Make a report for ${client.name}`}
            icon="file-document"
            variant="dark"
            onPress={() => router.push({ pathname: '/export', params: { client: String(client.id) } })}
            testID="client-report"
          />
          <Text variant="small" color="textMuted">
            Money a client pays back is usually not deducted from your tax as well. Ask your accountant how to record it.
          </Text>
        </>
      ) : null}
    </FlowScreen>
  );
}

export default function ClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useDataStore((state) => state.clients.find((candidate) => candidate.id === Number(id)));
  if (id !== 'new' && !client) {
    return (
      <FlowScreen title="Client">
        <EmptyState scene="wrong" title="Client not found" body="It may have been deleted." actionLabel="Go back" onAction={leave} />
      </FlowScreen>
    );
  }
  return <ClientForm key={id} client={client ?? null} />;
}
