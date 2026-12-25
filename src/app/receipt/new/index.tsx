import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { checkAmount, checkMerchant, currencySymbol } from '@/domain';
import { confirmLeaveReceipt, discardUnsavedPhoto, RECEIPT_STEPS, ReceiptPhoto } from '@/features/receiptFlow';
import { useReceiptFlow } from '@/store/draftStore';
import { Card, DateField, Field, FlowScreen, Text, space } from '@/ui';

export default function ReceiptDetailsScreen() {
  const flow = useReceiptFlow();
  const [submitted, setSubmitted] = useState(false);

  // This page is the bottom of the flow, so it goes away exactly when the flow ends.
  useEffect(() => discardUnsavedPhoto, []);

  const { scan } = flow;
  const merchantError = checkMerchant(flow.merchant);
  const amountError = checkAmount(flow.amount).error;
  const readSomething = Boolean(scan?.parsed && (scan.parsed.merchant || scan.parsed.totalMinor || scan.parsed.date));
  const notice = scan?.scanned
    ? readSomething
      ? 'Filled in from your photo. Check each value against the receipt.'
      : 'The scanner could not read this receipt. Enter the details from the photo.'
    : null;

  const next = () => {
    setSubmitted(true);
    if (!merchantError && !amountError) router.push('/receipt/new/category');
  };

  return (
    <FlowScreen
      step={1}
      steps={RECEIPT_STEPS}
      onBack={null}
      onClose={confirmLeaveReceipt}
      heading={scan?.imageUri ? 'Check the details' : 'What did you pay?'}
      lead={scan?.imageUri ? undefined : 'Enter the merchant, the total and the date from your receipt.'}
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: next, testID: 'receipt-next' }}>
      {scan?.imageUri ? <ReceiptPhoto uri={scan.imageUri} /> : null}
      {notice ? (
        <Card tone="tint">
          <Text variant="small" testID="receipt-notice">
            {notice}
          </Text>
        </Card>
      ) : null}
      <Field
        label="Merchant"
        value={flow.merchant}
        onChangeText={(merchant) => flow.patch({ merchant })}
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
            value={flow.amount}
            onChangeText={(amount) => flow.patch({ amount })}
            keyboardType="decimal-pad"
            placeholder="0.00"
            prefix={currencySymbol(flow.currency)}
            error={submitted ? amountError : null}
            testID="receipt-amount"
          />
        </View>
        <View style={styles.flex}>
          <DateField label="Date" value={flow.date} onChange={(date) => flow.patch({ date })} />
        </View>
      </View>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});
