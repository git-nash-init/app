import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { maybeShowInterstitial, spendExport, unlockExportPass, unlockSingleExport, type UnlockOutcome } from '@/ads/flows';
import { ADS_FOR_EXPORT_PASS, canExport, EXPORT_PASS_HOURS, hasExportPass } from '@/ads/gating';
import { EXPORT_STEPS, useExportReport } from '@/features/exportFlow';
import { leaveFlow } from '@/features/tripFlow';
import { exportReport, type ExportFormat } from '@/services/exporter';
import { useEntitlementsStore } from '@/store/entitlementsStore';
import { useExportFlow } from '@/store/exportFlowStore';
import { ActionCard, Button, FlowScreen, Sheet, Text, notify, space, toast, useColors } from '@/ui';

export default function ExportFormatScreen() {
  const colors = useColors();
  const { period, report } = useExportReport();
  const entitlements = useEntitlementsStore((state) => state.entitlements);

  const [working, setWorking] = useState<ExportFormat | null>(null);
  const [wanted, setWanted] = useState<ExportFormat | null>(null);
  const [adProgress, setAdProgress] = useState<string | null>(null);
  // Read once per mount: a pass expiring while the page is open is re-checked when exporting.
  const [openedAt] = useState(() => Date.now());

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
      useExportFlow.getState().setLastFormat(format);
      router.push('/export/done');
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
      step={3}
      steps={EXPORT_STEPS}
      onClose={leaveFlow}
      eyebrow={period.label}
      heading="Choose a format"
      lead="The report is created on your phone and shared only where you choose.">
      <View style={styles.options}>
        <ActionCard
          emphasis
          icon="file-pdf-box"
          title="PDF report"
          body="Formatted for your accountant or your records"
          onPress={() => requestExport('pdf')}
          disabled={working !== null}
          testID="export-pdf"
        />
        <ActionCard
          icon="file-delimited-outline"
          title="CSV spreadsheet"
          body="Opens in Excel, Google Sheets or tax software"
          onPress={() => requestExport('csv')}
          disabled={working !== null}
          testID="export-csv"
        />
      </View>

      {working ? (
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text variant="small" color="textMuted">
            Creating your {working.toUpperCase()} report…
          </Text>
        </View>
      ) : (
        <Text variant="small" color="textMuted" align="center" testID="export-status">
          {status}
        </Text>
      )}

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
            unlockThenExport(() => unlockExportPass((watched, total) => setAdProgress(`Ad ${watched} of ${total} done`))).catch(
              () => undefined
            )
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
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.sm },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
