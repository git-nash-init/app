import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import {
  amountText,
  CATEGORY_LABEL,
  checkAmount,
  checkMerchant,
  CURRENCIES,
  currencySymbol,
  isValidGstNumber,
  isVehicleCost,
  RECEIPT_CATEGORIES,
  todayIso,
  type Receipt,
  type ReceiptInput,
} from '@/domain';
import { CATEGORY_ICON } from '@/features/activity';
import { ClientPicker, defaultVehicleId, VehiclePicker, vehicleForReceipt } from '@/features/EntryTags';
import { leaveAfterConfirm } from '@/features/navigation';
import { receiptImageUri } from '@/services/images';
import { useDataStore } from '@/store/dataStore';
import type { ReceiptScan } from '@/store/handoffStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Card, Chip, DateField, Field, FlowScreen, ScalePressable, Text, haptic, radius, space, useColors } from '@/ui';

/** The receipt photo. Tap to enlarge it for checking against the fields. */
function ReceiptPhoto({ uri }: { uri: string }) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  return (
    <ScalePressable
      onPress={() => setExpanded((value) => !value)}
      pressedScale={0.99}
      accessibilityRole="imagebutton"
      accessibilityLabel="Receipt photo"
      accessibilityHint={expanded ? 'Shrinks the photo' : 'Enlarges the photo'}
      style={[styles.photo, { backgroundColor: colors.ink, height: expanded ? 520 : 168 }]}>
      <Image source={{ uri }} style={styles.fill} resizeMode="contain" accessibilityIgnoresInvertColors />
    </ScalePressable>
  );
}

export interface ReceiptFormProps {
  /** The receipt being edited, or null for a new one. */
  receipt: Receipt | null;
  scan?: ReceiptScan | null;
  onSave: (input: ReceiptInput) => Promise<void>;
  onDelete?: () => void;
}

/** Everything about one receipt on one screen; a scan arrives with the fields already filled in. */
export function ReceiptForm({ receipt, scan = null, onSave, onDelete }: ReceiptFormProps) {
  const { currency: homeCurrency, rateMode, region } = useSettingsStore((state) => state.settings);
  const vehicles = useDataStore((state) => state.vehicles);
  const [initial] = useState(() => ({
    merchant: receipt?.merchant ?? scan?.parsed?.merchant ?? '',
    amount: amountText(receipt?.amountMinor ?? scan?.parsed?.totalMinor),
    date: receipt?.date ?? scan?.parsed?.date ?? todayIso(),
    currency: receipt?.currency ?? homeCurrency,
    category: receipt?.category ?? scan?.parsed?.category ?? ('other' as const),
    notes: receipt?.notes ?? '',
    vehicleId: receipt?.vehicleId ?? defaultVehicleId(vehicles),
    clientId: receipt?.clientId ?? null,
    gst: amountText(receipt?.gstMinor ?? scan?.parsed?.gstMinor),
    gstNumber: receipt?.gstNumber ?? scan?.parsed?.gstNumber ?? '',
  }));
  const [values, setValues] = useState(initial);
  const [showCurrency, setShowCurrency] = useState(initial.currency !== homeCurrency);
  // Also shown on old bills after moving to another country, so nothing is hidden.
  const showGst = region === 'IN' || initial.gst !== '' || initial.gstNumber !== '';
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const patch = (next: Partial<typeof initial>) => setValues((current) => ({ ...current, ...next }));

  const { minor, error: amountError } = checkAmount(values.amount);
  const merchantError = checkMerchant(values.merchant);
  const gst = values.gst.trim() === '' ? { minor: null, error: null } : checkAmount(values.gst);
  const gstError = gst.error ?? (gst.minor !== null && !amountError && gst.minor >= minor ? 'GST has to be less than the total' : null);
  const gstNumber = values.gstNumber.toUpperCase().replace(/\s/g, '');
  const gstNumberError = gstNumber !== '' && !isValidGstNumber(gstNumber) ? 'Check the number: 15 letters and digits, as printed on the bill' : null;
  const imageFile = receipt?.imageFile ?? scan?.imageFile ?? null;
  const review = receipt?.needsReview ?? false;
  const dirty = scan !== null || Object.keys(initial).some((key) => values[key as keyof typeof initial] !== initial[key as keyof typeof initial]);

  const notice = review
    ? 'Imported in a batch. Check the merchant, date and total against the photo, then save.'
    : scan?.scanned
      ? scan.parsed && (scan.parsed.merchant || scan.parsed.totalMinor || scan.parsed.date)
        ? 'Filled in from your photo. Check each value against the receipt.'
        : 'The scanner could not read this receipt. Enter the details from the photo.'
      : null;

  const save = async () => {
    setSubmitted(true);
    if (amountError || merchantError || (showGst && (gstError || gstNumberError))) {
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        date: values.date,
        merchant: values.merchant.trim(),
        amountMinor: minor,
        currency: values.currency,
        category: values.category,
        notes: values.notes.trim(),
        imageFile,
        ocrText: receipt?.ocrText ?? scan?.ocrText ?? null,
        needsReview: false,
        vehicleId: vehicleForReceipt(values.category, values.vehicleId),
        clientId: values.clientId,
        gstNumber: gstNumber || null,
        gstMinor: gst.minor,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <FlowScreen
      title={review ? 'Check receipt' : receipt ? 'Edit receipt' : 'Add a receipt'}
      backIcon="close"
      onBack={() =>
        leaveAfterConfirm(
          dirty,
          receipt ? 'Discard your changes?' : 'Discard this receipt?',
          scan ? 'The photo and what you have entered will not be saved.' : 'What you have entered will not be saved.'
        )
      }
      primary={{
        label: review ? 'Confirm and save' : receipt ? 'Save changes' : 'Save receipt',
        icon: 'check-bold',
        onPress: () => save().catch(() => undefined),
        loading: saving,
        testID: 'receipt-save',
      }}
      secondary={
        onDelete ? { label: 'Delete receipt', icon: 'trash-can-outline', variant: 'danger', onPress: onDelete, testID: 'receipt-delete' } : undefined
      }>
      {imageFile ? <ReceiptPhoto uri={receiptImageUri(imageFile)} /> : null}
      {notice ? (
        <Card tone="warning">
          <Text variant="bodyStrong" color="onPrimary" testID="receipt-notice">
            {notice}
          </Text>
        </Card>
      ) : null}

      <Field
        large
        label="Total"
        value={values.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        placeholder="0.00"
        prefix={currencySymbol(values.currency)}
        autoFocus={!receipt && !scan}
        error={submitted ? amountError : null}
        testID="receipt-amount"
      />
      <Field
        label="Paid to"
        value={values.merchant}
        onChangeText={(merchant) => patch({ merchant })}
        placeholder="Shop or supplier"
        maxLength={80}
        autoCapitalize="words"
        error={submitted ? merchantError : null}
        testID="receipt-merchant"
      />

      <View style={styles.group}>
        <Text variant="smallStrong">Category</Text>
        <View style={styles.wrap} accessibilityRole="radiogroup">
          {RECEIPT_CATEGORIES.map((option) => (
            <Chip
              key={option}
              label={CATEGORY_LABEL[option]}
              icon={CATEGORY_ICON[option]}
              selected={values.category === option}
              onPress={() => patch({ category: option })}
              testID={`category-${option}`}
            />
          ))}
        </View>
        {isVehicleCost(values) ? (
          <Text variant="small" color="textMuted">
            {rateMode === 'actual'
              ? 'The work share of this counts, worked out from your trips or odometer readings.'
              : 'Tracked but left out of your savings estimate, because the mileage rate already covers it.'}
          </Text>
        ) : null}
      </View>
      {isVehicleCost(values) ? <VehiclePicker value={values.vehicleId} onChange={(vehicleId) => patch({ vehicleId })} /> : null}
      <ClientPicker value={values.clientId} onChange={(clientId) => patch({ clientId })} />

      {showGst ? (
        <View style={styles.group}>
          <View style={styles.stretch}>
            <Field
              label="GST in this total (optional)"
              value={values.gst}
              onChangeText={(next) => patch({ gst: next })}
              keyboardType="decimal-pad"
              prefix={currencySymbol(values.currency)}
              placeholder="0.00"
              error={submitted ? gstError : null}
              helper="CGST and SGST added together, or IGST."
              testID="receipt-gst"
            />
          </View>
          <View style={styles.stretch}>
            <Field
              label="Seller's GST number (optional)"
              value={values.gstNumber}
              onChangeText={(next) => patch({ gstNumber: next })}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              placeholder="GSTIN on the bill"
              error={submitted ? gstNumberError : null}
              testID="receipt-gst-number"
            />
          </View>
          <Text variant="small" color="textMuted">
            Listed in your report for your accountant. MileSnap does not say whether it can be claimed.
          </Text>
        </View>
      ) : null}

      <DateField label="Date" value={values.date} onChange={(date) => patch({ date })} />

      <View style={styles.group}>
        {showCurrency ? (
          <>
            <Text variant="smallStrong">Currency</Text>
            <View style={styles.wrap}>
              {CURRENCIES.map((option) => (
                <Chip key={option} label={option} selected={values.currency === option} onPress={() => patch({ currency: option })} />
              ))}
            </View>
            {values.currency !== homeCurrency ? (
              <Text variant="small" color="textMuted">
                Receipts not in {homeCurrency} stay in your log but are left out of totals and reports.
              </Text>
            ) : null}
          </>
        ) : (
          <Chip label={`Paid in ${values.currency}. Change currency`} onPress={() => setShowCurrency(true)} testID="receipt-currency" />
        )}
      </View>
      <Field
        label="Notes (optional)"
        value={values.notes}
        onChangeText={(notes) => patch({ notes })}
        placeholder="What it was for"
        maxLength={200}
        multiline
        testID="receipt-notes"
      />
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: radius.cut, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  stretch: { alignSelf: 'stretch' },
  group: { gap: space.xs, alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
