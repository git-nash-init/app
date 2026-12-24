import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { maybeShowInterstitial, spendExport, unlockExportPass, unlockSingleExport, type UnlockOutcome } from '@/ads/flows';
import { ADS_FOR_EXPORT_PASS, canExport, EXPORT_PASS_HOURS, hasExportPass } from '@/ads/gating';
import {
  buildReport,
  effectiveSchedule,
  formatDate,
  formatDistance,
  lastDayOf,
  formatMoney,
  monthName,
  monthRange,
  taxYearLabel,
  taxYearOf,
  taxYearRange,
  todayIso,
  type DateRange,
  type PeriodKind,
} from '@/domain';
import { exportReport, type ExportFormat } from '@/services/exporter';
import { useDataStore } from '@/store/dataStore';
import { useEntitlementsStore } from '@/store/entitlementsStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Button, Card, Divider, IconButton, Screen, SectionHeader, Segmented, Sheet, Text, notify, space, toast, useColors } from '@/ui';

interface Period {
  range: DateRange;
  title: string;
  label: string;
  isLatest: boolean;
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <Text variant={strong ? 'bodyStrong' : 'body'} color={strong ? 'text' : 'textMuted'} style={styles.lineLabel}>
        {label}
      </Text>
      <Text variant="bodyStrong" tabular>
        {value}
      </Text>
    </View>
  );
}

export default function ExportScreen() {
  const colors = useColors();
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const entitlements = useEntitlementsStore((state) => state.entitlements);

  const [kind, setKind] = useState<PeriodKind>('month');
  /** How many months / tax years back from the current one. */
  const [offset, setOffset] = useState(0);
  const [working, setWorking] = useState<ExportFormat | null>(null);
  const [wanted, setWanted] = useState<ExportFormat | null>(null);
  const [adProgress, setAdProgress] = useState<string | null>(null);
  // Read once per mount: a pass expiring while the screen is open is re-checked when exporting.
  const [openedAt] = useState(() => Date.now());

  const today = todayIso();
  const taxYearStart = useMemo(() => effectiveSchedule(settings).taxYearStart, [settings]);

  const period = useMemo((): Period => {
    if (kind === 'month') {
      const [year, month] = today.split('-').map(Number);
      const index = year * 12 + (month - 1) - offset;
      const y = Math.floor(index / 12);
      const m = (index % 12) + 1;
      const label = `${monthName(m)} ${y}`;
      return { range: monthRange(y, m), title: `${label} tax report`, label, isLatest: offset === 0 };
    }
    const taxYear = taxYearOf(today, taxYearStart) - offset;
    const label = `Tax year ${taxYearLabel(taxYear, taxYearStart)}`;
    return { range: taxYearRange(taxYear, taxYearStart), title: `${label} report`, label, isLatest: offset === 0 };
  }, [kind, offset, today, taxYearStart]);

  const report = useMemo(
    () => buildReport(trips, receipts, settings, period.range, period.title, formatDate(today)),
    [trips, receipts, settings, period, today]
  );
  const { summary } = report;
  const isEmpty = report.trips.length === 0 && report.receipts.length === 0;
  const money = (minor: number) => formatMoney(minor, settings.currency);

  const passActive = hasExportPass(entitlements, openedAt);
  const hoursLeft = Math.max(1, Math.ceil((entitlements.exportPassUntil - openedAt) / 3_600_000));
  const status = passActive
    ? `Unlimited exports for the next ${hoursLeft} ${hoursLeft === 1 ? 'hour' : 'hours'}.`
    : entitlements.exportCredits > 0
      ? `${entitlements.exportCredits} ${entitlements.exportCredits === 1 ? 'export' : 'exports'} unlocked.`
      : 'Exports are free: watch one short ad per report, or two for a 24-hour pass.';

  /** `afterAd` is true when a rewarded ad was just watched, so no second full-screen ad follows. */
  const runExport = async (format: ExportFormat, afterAd: boolean) => {
    setWorking(format);
    try {
      await exportReport(report, format);
      await spendExport();
      toast(`${format.toUpperCase()} report ready`);
      if (!afterAd) maybeShowInterstitial('export_completed').catch(() => undefined);
    } catch {
      notify('Export failed', 'The report could not be created. Free up some storage and try again.');
    } finally {
      setWorking(null);
    }
  };

  const requestExport = (format: ExportFormat) => {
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
    <Screen topInset={false}>
      <Segmented<PeriodKind>
        label="Report period"
        value={kind}
        onChange={(next) => {
          setKind(next);
          setOffset(0);
        }}
        options={[
          { value: 'month', label: 'Monthly' },
          { value: 'year', label: 'Tax year' },
        ]}
      />

      <Card style={styles.stepper} padded={false}>
        <IconButton icon="chevron-left" label="Previous period" onPress={() => setOffset((value) => value + 1)} testID="period-prev" />
        <View style={styles.stepperText}>
          <Text variant="title" align="center" testID="period-label">
            {period.label}
          </Text>
          <Text variant="small" color="textMuted" align="center">
            {formatDate(period.range.from, { year: false })} to {formatDate(lastDayOf(period.range))}
          </Text>
        </View>
        <IconButton
          icon="chevron-right"
          label="Next period"
          onPress={() => setOffset((value) => Math.max(0, value - 1))}
          disabled={period.isLatest}
          color={period.isLatest ? colors.outline : undefined}
          testID="period-next"
        />
      </Card>

      <SectionHeader title="What the report contains" />
      <Card style={styles.summary}>
        <Line
          label={`Business trips (${summary.businessTripCount})`}
          value={formatDistance(summary.businessDistanceM, settings.distanceUnit)}
        />
        <Line label="Mileage deduction" value={money(summary.mileageDeductionMinor)} />
        <Line label={`Receipts (${summary.receiptCount})`} value={money(summary.receiptsTotalMinor)} />
        {summary.receiptsByCategory.fuel > 0 ? (
          <Line label="Less fuel, covered by the mileage rate" value={money(-summary.receiptsByCategory.fuel)} />
        ) : null}
        <Divider />
        <Line label="Total deductions" value={money(summary.deductibleTotalMinor)} strong />
        <Line label={`Estimated saving at ${settings.taxRatePct}%`} value={money(summary.estimatedSavingsMinor)} />
        {summary.otherCurrencyReceiptCount > 0 ? (
          <Text variant="small" color="textMuted">
            {summary.otherCurrencyReceiptCount} receipt(s) in another currency are listed but not totalled.
          </Text>
        ) : null}
      </Card>

      {isEmpty ? (
        <Card tone="variant">
          <Text color="textMuted" align="center">
            Nothing was logged in this period, so there is nothing to export.
          </Text>
        </Card>
      ) : (
        <View style={styles.buttons}>
          <Button
            label="Export PDF"
            icon="file-pdf-box"
            onPress={() => requestExport('pdf')}
            loading={working === 'pdf'}
            disabled={working !== null}
            testID="export-pdf"
          />
          <Button
            label="Export CSV"
            icon="file-delimited-outline"
            variant="tonal"
            onPress={() => requestExport('csv')}
            loading={working === 'csv'}
            disabled={working !== null}
            testID="export-csv"
          />
        </View>
      )}

      <Text variant="small" color="textMuted" align="center" testID="export-status">
        {status}
        {'\n'}Reports are created on your phone and shared only where you choose.
      </Text>

      <Sheet visible={wanted !== null} onClose={() => (adProgress ? undefined : setWanted(null))} title="Unlock this export">
        <Text color="textMuted">
          MileSnap is free and has no subscription. A short ad pays for each report, and you can close this if you would
          rather not.
        </Text>
        <Button
          label="Watch 1 ad · export this report"
          icon="play-circle-outline"
          onPress={() => unlockThenExport(unlockSingleExport).catch(() => undefined)}
          disabled={adProgress !== null}
          testID="unlock-export-once"
        />
        <Button
          label={`Watch ${ADS_FOR_EXPORT_PASS} ads · unlimited for ${EXPORT_PASS_HOURS} hours`}
          icon="clock-check-outline"
          variant="tonal"
          onPress={() =>
            unlockThenExport(() =>
              unlockExportPass((watched, total) => setAdProgress(`Ad ${watched} of ${total} done`))
            ).catch(() => undefined)
          }
          disabled={adProgress !== null}
          testID="unlock-export-pass"
        />
        {adProgress ? (
          <Text variant="small" color="textMuted" align="center" accessibilityLiveRegion="polite">
            {adProgress}
          </Text>
        ) : (
          <Button label="Not now" variant="text" onPress={() => setWanted(null)} />
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.xs },
  stepperText: { flex: 1, gap: 2 },
  summary: { gap: space.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  lineLabel: { flex: 1 },
  buttons: { gap: space.md },
});
