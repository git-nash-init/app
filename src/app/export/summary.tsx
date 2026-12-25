import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { formatDistance, formatMoney, numberText } from '@/domain';
import { EXPORT_STEPS, useExportReport } from '@/features/exportFlow';
import { leaveFlow } from '@/features/tripFlow';
import { Card, Divider, FlowScreen, Line, Text, space } from '@/ui';

export default function ExportSummaryScreen() {
  const { period, report, isEmpty, settings } = useExportReport();
  const { summary } = report;
  const money = (minor: number) => formatMoney(minor, settings.currency);

  return (
    <FlowScreen
      step={2}
      steps={EXPORT_STEPS}
      onClose={leaveFlow}
      eyebrow={period.label}
      heading="What the report contains"
      lead="Every trip and receipt in the period is listed line by line, with these totals on the first page."
      primary={{ label: 'Choose a format', trailingIcon: 'arrow-right', onPress: () => router.push('/export/format'), disabled: isEmpty, testID: 'export-next' }}>
      <Card style={styles.summary}>
        <Line label={`Business trips (${summary.businessTripCount})`} value={formatDistance(summary.businessDistanceM, settings.distanceUnit)} />
        <Line label="Mileage deduction" value={money(summary.mileageDeductionMinor)} testID="summary-mileage" />
        <Line label={`Receipts (${summary.receiptCount})`} value={money(summary.receiptsTotalMinor)} />
        {summary.receiptsByCategory.fuel > 0 ? (
          <Line label="Less fuel, covered by the mileage rate" value={money(-summary.receiptsByCategory.fuel)} />
        ) : null}
        <Divider />
        <Line label="Total deductions" value={money(summary.deductibleTotalMinor)} strong testID="summary-total" />
        <Line label={`Estimated saving at ${numberText(settings.taxRatePct)}%`} value={money(summary.estimatedSavingsMinor)} />
      </Card>
      {summary.otherCurrencyReceiptCount > 0 ? (
        <Text variant="small" color="textMuted">
          {summary.otherCurrencyReceiptCount} receipt(s) in another currency are listed but not totalled.
        </Text>
      ) : null}
      <Text variant="legal" color="textMuted">
        Estimates only, not tax advice. Check rates and eligibility with your accountant.
      </Text>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.sm },
});
