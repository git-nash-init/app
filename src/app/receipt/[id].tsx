import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  amountText,
  CATEGORY_LABEL,
  checkAmount,
  checkMerchant,
  CURRENCIES,
  currencySymbol,
  RECEIPT_CATEGORIES,
  type Receipt,
  type ReceiptInput,
} from '@/domain';
import { CATEGORY_ICON } from '@/features/activity';
import { ReceiptPhoto } from '@/features/receiptFlow';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, Chip, DateField, EmptyState, Field, FlowScreen, Text, confirm, notify, space, toast } from '@/ui';

function close(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/receipts');
}

/** Editing keeps everything on one page: the user is fixing one thing, not starting over. */
function EditReceipt({ receipt }: { receipt: Receipt }) {
  const homeCurrency = useSettingsStore((state) => state.settings.currency);

  const [merchant, setMerchant] = useState(receipt.merchant);
  const [date, setDate] = useState(receipt.date);
  const [amount, setAmount] = useState(amountText(receipt.amountMinor));
  const [currency, setCurrency] = useState(receipt.currency);
  const [category, setCategory] = useState(receipt.category);
  const [notes, setNotes] = useState(receipt.notes);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const { minor, error: amountError } = checkAmount(amount);
  const merchantError = checkMerchant(merchant);

  const save = async () => {
    setSubmitted(true);
    if (amountError || merchantError) return;
    const input: ReceiptInput = {
      date,
      merchant: merchant.trim(),
      amountMinor: minor,
      currency,
      category,
      notes: notes.trim(),
      imageUri: receipt.imageUri,
      ocrText: receipt.ocrText,
      needsReview: false,
    };
    setSaving(true);
    try {
      await useDataStore.getState().editReceipt(receipt.id, input);
      toast(receipt.needsReview ? 'Receipt confirmed' : 'Receipt updated');
      close();
    } catch {
      notify('Could not save', 'The receipt was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this receipt?',
      message: 'The receipt and its photo will be removed from this device. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await useDataStore.getState().removeReceipt(receipt.id);
      toast('Receipt deleted');
      close();
    } catch {
      notify('Could not delete', 'The receipt was not deleted. Please try again.');
    }
  };

  return (
    <FlowScreen
      title={receipt.needsReview ? 'Review receipt' : 'Edit receipt'}
      primary={{
        label: receipt.needsReview ? 'Confirm and save' : 'Save changes',
        icon: 'check',
        onPress: () => save().catch(() => undefined),
        loading: saving,
        testID: 'receipt-save',
      }}
      secondary={{ label: 'Delete receipt', icon: 'trash-can-outline', variant: 'danger', onPress: () => remove().catch(() => undefined), testID: 'receipt-delete' }}>
      {receipt.imageUri ? <ReceiptPhoto uri={receipt.imageUri} /> : null}
      {receipt.needsReview ? (
        <Card tone="tint">
          <Text variant="small">Imported in a batch. Check the merchant, date and total against the photo, then save.</Text>
        </Card>
      ) : null}

      <Field
        label="Merchant"
        value={merchant}
        onChangeText={setMerchant}
        placeholder="Who you paid"
        maxLength={80}
        autoCapitalize="words"
        error={submitted ? merchantError : null}
        testID="receipt-merchant"
      />
      <View style={styles.pair}>
        <View style={styles.flex}>
          <Field
            label="Total"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            prefix={currencySymbol(currency)}
            error={submitted ? amountError : null}
            testID="receipt-amount"
          />
        </View>
        <View style={styles.flex}>
          <DateField label="Date" value={date} onChange={setDate} />
        </View>
      </View>

      <View style={styles.group}>
        <Text variant="smallStrong" color="textMuted">
          Category
        </Text>
        <View style={styles.wrap}>
          {RECEIPT_CATEGORIES.map((option) => (
            <Chip
              key={option}
              label={CATEGORY_LABEL[option]}
              icon={CATEGORY_ICON[option]}
              selected={category === option}
              onPress={() => setCategory(option)}
            />
          ))}
        </View>
        {category === 'fuel' ? (
          <Text variant="small" color="textMuted">
            Fuel is tracked but not added to your savings estimate, because the mileage rate already covers it.
          </Text>
        ) : null}
      </View>

      <View style={styles.group}>
        <Text variant="smallStrong" color="textMuted">
          Currency
        </Text>
        <View style={styles.wrap}>
          {CURRENCIES.map((option) => (
            <Chip key={option} label={option} selected={currency === option} onPress={() => setCurrency(option)} />
          ))}
        </View>
        {currency !== homeCurrency ? (
          <Text variant="small" color="textMuted">
            Receipts in a currency other than {homeCurrency} are kept in your log but left out of totals and reports.
          </Text>
        ) : null}
      </View>

      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="What it was for" maxLength={200} multiline />
    </FlowScreen>
  );
}

export default function EditReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const receipt = useDataStore((state) => state.receipts.find((candidate) => candidate.id === Number(id)));

  if (!receipt) {
    return (
      <FlowScreen title="Edit receipt">
        <EmptyState icon="receipt-text-remove-outline" title="Receipt not found" body="It may have been deleted." actionLabel="Go back" onAction={close} />
      </FlowScreen>
    );
  }
  // Keyed so the fields reload if a different receipt is opened in the same page instance.
  return <EditReceipt key={receipt.id} receipt={receipt} />;
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  group: { gap: space.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
