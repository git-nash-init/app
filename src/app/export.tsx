import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { maybeShowInterstitial, spendExport, unlockExportPass, unlockSingleExport, type UnlockOutcome } from '@/ads/flows';
import { ADS_FOR_EXPORT_PASS, canExport, EXPORT_PASS_HOURS, hasExportPass } from '@/ads/gating';
import {
  buildReport,
  formatDate,
  formatDistance,
  formatMoney,
  formatRate,
  lastDayOf,
  numberText,
  reportPeriod,
  todayIso,
  type PeriodKind,
  otherCurrencyReceipts,
  REGIONS,
} from '@/domain';
import { exportReport, type ExportFormat } from '@/services/exporter';
import { useDataStore } from '@/store/dataStore';
import { useEntitlementsStore } from '@/store/entitlementsStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useLog } from '@/store/useLog';
import { Button, Card, Chip, Divider, FlowScreen, IconButton, Line, SceneArt, Segmented, Sheet, Text, celebrate, notify, space, toast, useColors } from '@/ui';

export default function ExportScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const log = useLog();
  const clients = useDataStore((state) => state.clients);
  const income = useDataStore((state) => state.income);
  const params = useLocalSearchParams<{ client?: string }>();
  /** Null for the tax report; otherwise a claim to this client. */
  const [clientId, setClientId] = useState<number | null>(params.client ? Number(params.client) : null);
  const client = clients.find((candidate) => candidate.id === clientId) ?? null;
  const entitlements = useEntitlementsStore((state) => state.entitlements);

  const [kind, setKind] = useState<PeriodKind>('month');
  /** How many months or tax years back from the current one. */
  const [offset, setOffset] = useState(0);
  const [working, setWorking] = useState<ExportFormat | null>(null);
  const [wanted, setWanted] = useState<ExportFormat | null>(null);
  const [adProgress, setAdProgress] = useState<string | null>(null);
  // Read once per mount: a pass expiring while the page is open is re-checked when exporting.
  const [openedAt] = useState(() => Date.now());

  const today = todayIso();
  const period = useMemo(() => reportPeriod(kind, offset, today, REGIONS[settings.region].taxYearStart), [kind, offset, today, settings]);
  const report = useMemo(
    () =>
      buildReport(log, settings, period.range, client ? `${period.label} claim, ${client.name}` : period.title, formatDate(today), {
        clients,
        income,
        client,
      }),
    [log, settings, period, today, clients, income, client]
  );
  const { summary } = report;
  const actual = settings.rateMode === 'actual';
  const isEmpty = report.trips.length === 0 && report.receipts.length === 0 && report.income.length === 0;
  const money = (minor: number) => formatMoney(minor, settings.currency);

  const passActive = hasExportPass(entitlements, openedAt);
  const hoursLeft = Math.max(1, Math.ceil((entitlements.exportPassUntil - openedAt) / 3_600_000));
  const status = passActive
    ? `Unlimited exports for the next ${hoursLeft} ${hoursLeft === 1 ? 'hour' : 'hours'}.`
    : entitlements.exportCredits > 0
      ? `${entitlements.exportCredits} ${entitlements.exportCredits === 1 ? 'export' : 'exports'} unlocked.`
      : 'Free with one short ad per report, or two ads for 24 hours of exports.';

  /** `afterAd` is true when a rewarded ad was just watched, so no second full-screen ad follows. */
  const runExport = async (format: ExportFormat, afterAd: boolean) => {
    setWorking(format);
    try {
      await exportReport(report, format);
      await spendExport();
      celebrate(client ? `Claim for ${client.name} ready.` : `${period.label} report ready.`);
      if (!afterAd) maybeShowInterstitial('export_completed').catch(() => undefined);
    } catch {
      notify('Export failed', 'The report could not be created. Free up some storage and try again.');
    } finally {
      setWorking(null);
    }
  };

  const requestExport = (format: ExportFormat) => {
    if (working !== null) return;
    if (canExport(useEntitlementsStore.getState().entitlements, Date.now())) {
      runExport(format, false).catch(() => undefined);
    } else {
      setWanted(format);
    }
  };

  const unlockThenExport = async (unlock: () => Promise<UnlockOutcome>) => {
    if (!wanted) return;
    const format = wanted;
    setAdProgress('Loading ad…');
    let outcome: UnlockOutcome;
    try {
      outcome = await unlock();
    } finally {
      setAdProgress(null);
    }
    if (outcome === 'dismissed') {
      const kept = canExport(useEntitlementsStore.getState().entitlements, Date.now());
      toast(kept ? 'Pass not completed. You earned one export.' : 'Ad closed early, so nothing was unlocked');
      if (!kept) return;
    } else if (outcome === 'unlocked-no-ad') {
      toast('No ad available right now. This export is on us.');
    }
    setWanted(null);
    await runExport(format, outcome !== 'unlocked-no-ad');
  };

  return (
    <FlowScreen
      title={client ? 'Client claim' : 'Tax report'}
      hero={<SceneArt scene="city" ratio={2.3} />}
      primary={{
        label: client ? 'Share PDF claim' : 'Share PDF report',
        icon: 'file-pdf-box',
        onPress: () => requestExport('pdf'),
        disabled: isEmpty || working !== null,
        loading: working === 'pdf',
        testID: 'export-pdf',
      }}
      secondary={{
        label: 'Share CSV spreadsheet',
        icon: 'file-delimited',
        variant: 'outlined',
        onPress: () => requestExport('csv'),
        disabled: isEmpty || working !== null,
        loading: working === 'csv',
        testID: 'export-csv',
      }}>
      {clients.length > 0 ? (
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="What to include">
          <Chip label="Everything, for tax" selected={client === null} onPress={() => setClientId(null)} testID="report-all" />
          {clients.map((option) => (
            <Chip key={option.id} label={option.name} icon="account" selected={option.id === clientId} onPress={() => setClientId(option.id)} testID={`report-client-${option.name}`} />
          ))}
        </View>
      ) : null}
      <Segmented<PeriodKind>
        label="Report period"
        value={kind}
        onChange={(next) => {
          setKind(next);
          setOffset(0);
        }}
        options={[
          { value: 'month', label: 'Month', testID: 'period-month' },
          { value: 'year', label: 'Tax year', testID: 'period-year' },
        ]}
      />
      <View style={styles.stepper}>
        <IconButton icon="arrow-left" tone="surface" label="Previous period" onPress={() => setOffset(offset + 1)} testID="period-prev" />
        <View style={styles.stepperText}>
          <Text variant="title" align="center" testID="period-label">
            {period.label}
          </Text>
          <Text variant="small" color="textMuted" align="center">
            {formatDate(period.range.from, { year: false })} to {formatDate(lastDayOf(period.range))}
          </Text>
        </View>
        <IconButton icon="arrow-right" tone="surface" label="Next period" onPress={() => setOffset(Math.max(0, offset - 1))} disabled={period.isLatest} testID="period-next" />
      </View>

      <Card style={styles.summary}>
        {isEmpty ? (
          <Text color="textMuted" testID="period-contents">
            {client ? `Nothing is tagged with ${client.name} in this period. Choose the client on a trip or receipt first.` : 'No trips or receipts in this period. Pick another one to export.'}
          </Text>
        ) : client ? (
          <>
            <Line
              label={client.rate === null ? 'Driving, not charged' : `Driving at ${formatRate(client.rate, settings.currency, settings.distanceUnit)}`}
              value={client.rate === null ? formatDistance(summary.businessDistanceM, settings.distanceUnit) : money(summary.mileageDeductionMinor)}
            />
            <Line label={`Receipts (${summary.receiptCount})`} value={money(summary.deductibleTotalMinor - summary.mileageDeductionMinor)} />
            <Divider />
            <Line label="Total to claim" value={money(summary.deductibleTotalMinor)} strong testID="summary-total" />
          </>
        ) : (
          <>
            <Line label={`Business trips (${summary.businessTripCount})`} value={formatDistance(summary.businessDistanceM, settings.distanceUnit)} />
            <Line label={actual ? 'Vehicle costs, work share' : 'Mileage deduction'} value={money(summary.mileageDeductionMinor)} testID="summary-mileage" />
            <Line label={`Receipts (${summary.receiptCount})`} value={money(summary.receiptsTotalMinor)} />
            {summary.vehicleCostsMinor > 0 ? (
              <Line label={actual ? 'Less fuel and upkeep, counted above' : 'Less fuel and upkeep, covered by the rate'} value={money(-summary.vehicleCostsMinor)} />
            ) : null}
            <Divider />
            <Line label="Total deductions" value={money(summary.deductibleTotalMinor)} strong testID="summary-total" />
            {report.incomeMinor > 0 ? <Line label="Income, listed separately" value={money(report.incomeMinor)} /> : null}
            {report.gstMinor > 0 ? <Line label="GST on receipts, listed separately" value={money(report.gstMinor)} /> : null}
            <Line label={`Estimated saving at ${numberText(settings.taxRatePct)}%`} value={money(summary.estimatedSavingsMinor)} />
          </>
        )}
      </Card>
      {summary.otherCurrencyReceiptCount > 0 ? (
        <Text variant="small" color="textMuted">
          {otherCurrencyReceipts(summary.otherCurrencyReceiptCount)} listed but not totalled.
        </Text>
      ) : null}
      <Text variant="small" color="textMuted" testID="export-status">
        {status} The report is made on your phone and goes only where you share it.{client ? '' : ' Estimates only, not tax advice.'}
      </Text>

      <Sheet visible={wanted !== null} onClose={() => (adProgress ? undefined : setWanted(null))} title="One ad, one report">
        <Text color="textMuted">MileSnap is free and has no subscription. A short ad pays for each report.</Text>
        <Button
          label="Watch 1 ad for this report"
          icon="play"
          onPress={() => unlockThenExport(unlockSingleExport).catch(() => undefined)}
          disabled={adProgress !== null}
          testID="unlock-export-once"
        />
        <Button
          label={`Watch ${ADS_FOR_EXPORT_PASS} ads for ${EXPORT_PASS_HOURS} hours`}
          icon="fast-forward"
          variant="dark"
          onPress={() =>
            unlockThenExport(() => unlockExportPass((watched, total) => setAdProgress(`Ad ${watched} of ${total} done`))).catch(() => undefined)
          }
          disabled={adProgress !== null}
          testID="unlock-export-pass"
        />
        {adProgress ? (
          <View style={styles.busy} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.text} />
            <Text variant="small" color="textMuted">
              {adProgress}
            </Text>
          </View>
        ) : (
          <Button label="Not now" variant="text" onPress={() => setWanted(null)} />
        )}
      </Sheet>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  stepperText: { flex: 1 },
  summary: { gap: space.sm },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 48 },
});
