import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { CATEGORY_LABEL, checkAmount, checkMerchant, formatDate, formatMoney } from '@/domain';
import { confirmLeaveReceipt, RECEIPT_STEPS, saveNewReceipt } from '@/features/receiptFlow';
import { leaveFlow } from '@/features/tripFlow';
import { useReceiptFlow } from '@/store/draftStore';
import { Card, Divider, FlowScreen, Line, Text, space } from '@/ui';

export default function ReceiptReviewScreen() {
  const flow = useReceiptFlow();
  const [saving, setSaving] = useState(false);

  const { minor, error } = checkAmount(flow.amount);
  const invalid = error !== null || checkMerchant(flow.merchant) !== null;

  const save = async () => {
    if (invalid) return;
    setSaving(true);
    const saved = await saveNewReceipt();
    setSaving(false);
    if (saved) leaveFlow();
  };

  return (
    <FlowScreen
      step={3}
      steps={RECEIPT_STEPS}
      onClose={confirmLeaveReceipt}
      heading="Check and save"
      lead="Go back to change anything that looks wrong."
      primary={{ label: 'Save receipt', icon: 'check', onPress: () => save().catch(() => setSaving(false)), loading: saving, disabled: invalid, testID: 'receipt-save' }}>
      <Card style={styles.summary}>
        <Line label="Merchant" value={flow.merchant.trim()} testID="review-merchant" />
        <Line label="Date" value={formatDate(flow.date, { weekday: true })} />
        <Line label="Category" value={CATEGORY_LABEL[flow.category]} />
        {flow.notes.trim() ? <Line label="Notes" value={flow.notes.trim()} /> : null}
        <Line label="Photo" value={flow.scan?.imageUri ? 'Attached' : 'None'} />
        <Divider />
        <Line label="Total" value={formatMoney(minor, flow.currency)} strong testID="review-total" />
      </Card>
      {flow.category === 'fuel' ? (
        <Text variant="small" color="textMuted">
          Fuel is tracked but left out of your savings estimate: the mileage rate already covers it.
        </Text>
      ) : null}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.sm },
});
