import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { maybeShowInterstitial } from '@/ads/flows';
import {
  CATEGORY_LABEL,
  CURRENCIES,
  currencySymbol,
  parseDecimal,
  RECEIPT_CATEGORIES,
  todayIso,
  toMinor,
  type CurrencyCode,
  type Receipt,
  type ReceiptCategory,
  type ReceiptInput,
} from '@/domain';
import { deleteReceiptImage } from '@/services/images';
import { useDataStore } from '@/store/dataStore';
import type { ReceiptDraft } from '@/store/draftStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Chip, DateField, Field, ScalePressable, Text, confirm, notify, radius, space, toast, useColors } from '@/ui';

import { CATEGORY_ICON } from './activity';

export interface ReceiptFormProps {
  /** Edit mode when set; otherwise a new receipt. */
  receipt?: Receipt;
  /** A fresh scan to prefill a new receipt. */
  draft?: ReceiptDraft | null;
  onDone: () => void;
}

function amountText(minor: number | null | undefined): string {
  return minor && minor > 0 ? (minor / 100).toFixed(2) : '';
}

export function ReceiptForm({ receipt, draft, onDone }: ReceiptFormProps) {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);

  const [merchant, setMerchant] = useState(receipt?.merchant ?? draft?.parsed?.merchant ?? '');
  const [date, setDate] = useState(receipt?.date ?? draft?.parsed?.date ?? todayIso());
  const [amount, setAmount] = useState(amountText(receipt?.amountMinor ?? draft?.parsed?.totalMinor));
  const [currency, setCurrency] = useState<CurrencyCode>(receipt?.currency ?? settings.currency);
  const [category, setCategory] = useState<ReceiptCategory>(receipt?.category ?? draft?.parsed?.category ?? 'other');
  const [notes, setNotes] = useState(receipt?.notes ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const imageUri = receipt?.imageUri ?? draft?.imageUri ?? null;

  // A scanned photo that is never saved would be orphaned in app storage, so remove it on the way out.
  const kept = useRef(false);
  const draftImage = receipt ? null : (draft?.imageUri ?? null);
  useEffect(
    () => () => {
      if (draftImage && !kept.current) deleteReceiptImage(draftImage);
    },
    [draftImage]
  );

  const parsedAmount = parseDecimal(amount);
  const amountError =
    parsedAmount === null || parsedAmount <= 0
      ? 'Enter the receipt total'
      : parsedAmount > 1_000_000
        ? 'That total looks too large. Check the number.'
        : null;
  const merchantError = merchant.trim() ? null : 'Enter who you paid';

  const readSomething = Boolean(draft?.parsed && (draft.parsed.merchant || draft.parsed.totalMinor || draft.parsed.date));
  const notice = receipt?.needsReview
    ? 'Imported in a batch. Check the merchant, date and total against the photo, then save.'
    : draft?.scanned
      ? readSomething
        ? 'Filled in from your photo. Check the details before saving.'
        : 'The scanner could not read this receipt. Enter the details from the photo.'
      : null;

  const save = async () => {
    setSubmitted(true);
    if (amountError || merchantError || parsedAmount === null) return;
    const input: ReceiptInput = {
      date,
      merchant: merchant.trim(),
      amountMinor: toMinor(parsedAmount),
      currency,
      category,
      notes: notes.trim(),
      imageUri,
      ocrText: receipt?.ocrText ?? draft?.ocrText ?? null,
      needsReview: false,
    };
    setSaving(true);
    try {
      if (receipt) {
        await useDataStore.getState().editReceipt(receipt.id, input);
        toast(receipt.needsReview ? 'Receipt confirmed' : 'Receipt updated');
      } else {
        await useDataStore.getState().addReceipt(input);
        kept.current = true;
        toast('Receipt saved');
        // A natural pause: the cap in ads/gating decides whether anything is shown.
        maybeShowInterstitial('log_saved').catch(() => undefined);
      }
      onDone();
    } catch {
      notify('Could not save', 'The receipt was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!receipt) return;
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
      onDone();
    } catch {
      notify('Could not delete', 'The receipt was not deleted. Please try again.');
    }
  };

  return (
    <View style={styles.form}>
      {imageUri ? (
        <ScalePressable
          onPress={() => setExpanded((value) => !value)}
          pressedScale={0.99}
          accessibilityRole="imagebutton"
          accessibilityLabel="Receipt photo"
          accessibilityHint={expanded ? 'Shrinks the photo' : 'Enlarges the photo'}
          style={[styles.photo, { backgroundColor: colors.surfaceVariant, height: expanded ? 520 : 200 }]}>
          <Image source={{ uri: imageUri }} style={styles.fill} resizeMode="contain" accessibilityIgnoresInvertColors />
        </ScalePressable>
      ) : null}

      {notice ? (
        <Card tone="tertiary">
          <Text variant="small" color="onTertiaryContainer">
            {notice}
          </Text>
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
        {currency !== settings.currency ? (
          <Text variant="small" color="textMuted">
            Receipts in a currency other than {settings.currency} are kept in your log but left out of totals and reports.
          </Text>
        ) : null}
      </View>

      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="What it was for" maxLength={200} multiline />

      <Button
        label={receipt ? (receipt.needsReview ? 'Confirm and save' : 'Save changes') : 'Save receipt'}
        icon="check"
        onPress={save}
        loading={saving}
        testID="receipt-save"
      />
      {receipt ? <Button label="Delete receipt" icon="trash-can-outline" variant="danger" onPress={remove} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  pair: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
  group: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  photo: { borderRadius: radius.lg, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
});
