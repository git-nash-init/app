import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatDate, lastDayOf, type PeriodKind } from '@/domain';
import { EXPORT_STEPS, useExportReport } from '@/features/exportFlow';
import { leaveFlow } from '@/features/tripFlow';
import { useExportFlow } from '@/store/exportFlowStore';
import { Card, FlowScreen, IconButton, Segmented, Text, space } from '@/ui';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default function ExportPeriodScreen() {
  const kind = useExportFlow((state) => state.kind);
  const setKind = useExportFlow((state) => state.setKind);
  const step = useExportFlow((state) => state.step);
  const { period, report, isEmpty } = useExportReport();

  return (
    <FlowScreen
      step={1}
      steps={EXPORT_STEPS}
      onBack={null}
      onClose={leaveFlow}
      heading="Which period?"
      lead="Pick the month or tax year your report should cover."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/export/summary'), disabled: isEmpty, testID: 'export-next' }}
      footnote={isEmpty ? 'Nothing was logged in this period, so there is nothing to export.' : undefined}>
      <Segmented<PeriodKind>
        label="Report period"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'month', label: 'Monthly' },
          { value: 'year', label: 'Tax year' },
        ]}
      />

      <Card style={styles.stepper} padded={false}>
        <IconButton icon="chevron-left" label="Previous period" onPress={() => step(1)} testID="period-prev" />
        <View style={styles.stepperText}>
          <Text variant="title" align="center" testID="period-label">
            {period.label}
          </Text>
          <Text variant="small" color="textMuted" align="center">
            {formatDate(period.range.from, { year: false })} to {formatDate(lastDayOf(period.range))}
          </Text>
        </View>
        <IconButton icon="chevron-right" label="Next period" onPress={() => step(-1)} disabled={period.isLatest} testID="period-next" />
      </Card>

      <Text variant="small" color="textMuted" align="center" testID="period-contents">
        {isEmpty
          ? 'No trips or receipts in this period.'
          : `${plural(report.trips.length, 'trip', 'trips')} and ${plural(report.receipts.length, 'receipt', 'receipts')} in this period.`}
      </Text>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.xs },
  stepperText: { flex: 1, gap: 2 },
});
