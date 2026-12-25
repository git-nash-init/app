import { router } from 'expo-router';
import { useMemo } from 'react';

import { buildReport, effectiveSchedule, formatDate, reportPeriod, todayIso, type ReportData, type ReportPeriod, type Settings } from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useExportFlow } from '@/store/exportFlowStore';
import { useSettingsStore } from '@/store/settingsStore';

export const EXPORT_STEPS = 3;

/** Opens the export flow on its first page, on the current month. */
export function startExportFlow(): void {
  useExportFlow.getState().begin();
  router.push('/export');
}

/** The period chosen in the export flow and the report built for it. */
export function useExportReport(): { period: ReportPeriod; report: ReportData; isEmpty: boolean; settings: Settings } {
  const settings = useSettingsStore((state) => state.settings);
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const kind = useExportFlow((state) => state.kind);
  const offset = useExportFlow((state) => state.offset);

  const today = todayIso();
  const period = useMemo(() => reportPeriod(kind, offset, today, effectiveSchedule(settings).taxYearStart), [kind, offset, today, settings]);
  const report = useMemo(
    () => buildReport(trips, receipts, settings, period.range, period.title, formatDate(today)),
    [trips, receipts, settings, period, today]
  );
  return { period, report, isEmpty: report.trips.length === 0 && report.receipts.length === 0, settings };
}
