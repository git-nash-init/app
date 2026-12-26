import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { reportToCsv, reportToHtml, type ReportData } from '@/domain/report';

export type ExportFormat = 'pdf' | 'csv';

function fileName(report: ReportData, format: ExportFormat): string {
  const slug = report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `milesnap-${slug || 'report'}.${format}`;
}

/**
 * Builds the report file on the device and opens the system share sheet
 * (save to Drive, email to an accountant, …). Nothing is uploaded by the app.
 * Resolves once the file has been handed to the share sheet.
 */
export async function exportReport(report: ReportData, format: ExportFormat): Promise<void> {
  if (Platform.OS === 'web') {
    exportOnWeb(report, format);
    return;
  }

  const target = new File(Paths.cache, fileName(report, format));
  if (target.exists) target.delete();

  if (format === 'csv') {
    target.create();
    await target.write(reportToCsv(report));
  } else {
    const printed = await Print.printToFileAsync({ html: reportToHtml(report) });
    await new File(printed.uri).move(target);
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(target.uri, {
    mimeType: format === 'csv' ? 'text/csv' : 'application/pdf',
    UTI: format === 'csv' ? 'public.comma-separated-values-text' : 'com.adobe.pdf',
    dialogTitle: `Share ${report.title}`,
  });
}

/** Dev-preview fallback so the export flow can be exercised in a browser. */
function exportOnWeb(report: ReportData, format: ExportFormat): void {
  const body = format === 'csv' ? reportToCsv(report) : reportToHtml(report);
  const blob = new Blob([body], { type: format === 'csv' ? 'text/csv' : 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = format === 'csv' ? fileName(report, 'csv') : fileName(report, 'pdf').replace(/\.pdf$/, '.html');
  link.click();
  URL.revokeObjectURL(url);
}
