import { formatDate, inRange, lastDayOf, type DateRange } from './dates';
import { computeTripDeductions } from './deduction';
import { effectiveSchedule, REGIONS } from './regions';
import { CATEGORY_LABEL, summarise, type PeriodSummary } from './summary';
import { RECEIPT_CATEGORIES, type Receipt, type Settings, type Trip } from './types';
import { formatDistance, formatMoney, formatRate, metresToUnit, unitLabel } from './units';

export interface ReportData {
  title: string;
  range: DateRange;
  settings: Settings;
  summary: PeriodSummary;
  trips: (Trip & { deductionMinor: number })[];
  receipts: Receipt[];
  generatedOn: string;
}

export function buildReport(
  trips: readonly Trip[],
  receipts: readonly Receipt[],
  settings: Settings,
  range: DateRange,
  title: string,
  generatedOn: string
): ReportData {
  // Deductions need every trip of the tax year, so compute before filtering to the range.
  const deductions = computeTripDeductions(trips, effectiveSchedule(settings));
  const byDate = <T extends { date: string; id: number }>(a: T, b: T) =>
    a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1;
  return {
    title,
    range,
    settings,
    summary: summarise(trips, receipts, settings, range, deductions),
    trips: trips
      .filter((trip) => inRange(trip.date, range))
      .sort(byDate)
      .map((trip) => ({ ...trip, deductionMinor: deductions.get(trip.id) ?? 0 })),
    receipts: receipts.filter((receipt) => inRange(receipt.date, range)).sort(byDate),
    generatedOn,
  };
}

/** RFC 4180 quoting, plus a guard against spreadsheet formula injection in free-text cells. */
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const row = (cells: (string | number)[]) => cells.map(csvCell).join(',');
const money = (minor: number) => (minor / 100).toFixed(2);

/** One flat, spreadsheet-friendly file: a mileage section followed by an expenses section. */
export function reportToCsv(report: ReportData): string {
  const { settings, summary } = report;
  const unit = settings.distanceUnit;
  const lines: string[] = [];

  lines.push(row(['MileSnap report', report.title]));
  lines.push(row(['Period', `${report.range.from} to ${lastDayOf(report.range)}`]));
  lines.push(row(['Currency', settings.currency]));
  lines.push(row(['Generated', report.generatedOn]));
  lines.push('');

  lines.push(row(['MILEAGE']));
  lines.push(row(['Date', 'From', 'To', 'Purpose', `Distance (${unit})`, `Deduction (${settings.currency})`, 'Source', 'Notes']));
  for (const trip of report.trips) {
    lines.push(
      row([
        trip.date,
        trip.startLabel,
        trip.endLabel,
        trip.purpose === 'business' ? 'Business' : 'Personal',
        metresToUnit(trip.distanceM, unit).toFixed(2),
        money(trip.deductionMinor),
        trip.source === 'gps' ? 'GPS' : 'Manual',
        trip.notes,
      ])
    );
  }
  lines.push(
    row(['Total business', '', '', '', metresToUnit(summary.businessDistanceM, unit).toFixed(2), money(summary.mileageDeductionMinor), '', ''])
  );
  lines.push('');

  lines.push(row(['EXPENSES']));
  lines.push(row(['Date', 'Merchant', 'Category', `Amount`, 'Currency', 'Notes']));
  for (const receipt of report.receipts) {
    lines.push(
      row([receipt.date, receipt.merchant, CATEGORY_LABEL[receipt.category], money(receipt.amountMinor), receipt.currency, receipt.notes])
    );
  }
  lines.push(row([`Total (${settings.currency})`, '', '', money(summary.receiptsTotalMinor), settings.currency, '']));

  // CRLF line endings and a BOM so Excel opens it as UTF-8 without an import wizard.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rateDescription(settings: Settings): string {
  const preset = REGIONS[settings.region];
  if (settings.rateMode === 'regional' && preset.schedule) {
    return `${preset.rateName} (${preset.authority} published rates, applied by trip date)`;
  }
  return `Custom rate of ${formatRate(settings.customRate, settings.currency, settings.distanceUnit)}`;
}

/** Print-ready HTML for expo-print. Plain tables and system fonts so it renders the same on every WebView. */
export function reportToHtml(report: ReportData): string {
  const { settings, summary } = report;
  const { currency, distanceUnit: unit } = settings;
  const e = escapeHtml;
  const m = (minor: number) => e(formatMoney(minor, currency));

  const tripRows = report.trips
    .map(
      (trip) => `<tr>
        <td>${e(formatDate(trip.date))}</td>
        <td>${e([trip.startLabel, trip.endLabel].filter(Boolean).join(' → ') || '—')}${trip.notes ? `<div class="note">${e(trip.notes)}</div>` : ''}</td>
        <td>${trip.purpose === 'business' ? 'Business' : 'Personal'}</td>
        <td class="num">${e(formatDistance(trip.distanceM, unit))}</td>
        <td class="num">${trip.purpose === 'business' ? m(trip.deductionMinor) : '—'}</td>
      </tr>`
    )
    .join('');

  const receiptRows = report.receipts
    .map(
      (receipt) => `<tr>
        <td>${e(formatDate(receipt.date))}</td>
        <td>${e(receipt.merchant || '—')}${receipt.notes ? `<div class="note">${e(receipt.notes)}</div>` : ''}</td>
        <td>${e(CATEGORY_LABEL[receipt.category])}</td>
        <td class="num">${e(formatMoney(receipt.amountMinor, receipt.currency))}</td>
      </tr>`
    )
    .join('');

  const categoryRows = RECEIPT_CATEGORIES.filter((category) => summary.receiptsByCategory[category] > 0)
    .map(
      (category) =>
        `<tr><td>${e(CATEGORY_LABEL[category])}</td><td class="num">${m(summary.receiptsByCategory[category])}</td></tr>`
    )
    .join('');

  const otherCurrencyNote =
    summary.otherCurrencyReceiptCount > 0
      ? `<p class="fine">${summary.otherCurrencyReceiptCount} receipt(s) in another currency are listed but not included in the totals.</p>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${e(report.title)}</title>
<style>
  @page { margin: 18mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Inter, -apple-system, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: #28253B; font-size: 11px; line-height: 1.45; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #5266EB; padding-bottom: 10px; margin-bottom: 16px; }
  h1 { font-size: 20px; font-weight: 500; margin: 0; letter-spacing: 0.1px; }
  h2 { font-size: 11px; font-weight: 600; margin: 22px 0 8px; color: #3443B8; text-transform: uppercase; letter-spacing: 0.8px; }
  .brand { font-weight: 600; color: #3443B8; font-size: 12px; letter-spacing: 0.8px; text-transform: uppercase; }
  .meta { color: #554E7B; text-align: right; }
  .cards { display: flex; gap: 10px; }
  .card { flex: 1; background: #F4F3FD; border: 1px solid #DCDAF5; border-radius: 12px; padding: 10px 12px; }
  .card .label { color: #554E7B; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
  .card .value { font-size: 17px; font-weight: 600; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: #554E7B; border-bottom: 1px solid #A9A6C4; padding: 6px 6px; }
  td { padding: 6px 6px; border-bottom: 1px solid #E6E5F3; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  tfoot td { font-weight: 600; border-top: 1px solid #28253B; border-bottom: none; }
  .note { color: #686387; font-size: 10px; }
  .fine { color: #686387; font-size: 10px; margin-top: 8px; }
  .narrow { width: 50%; }
  .empty { color: #686387; padding: 10px 0; }
</style>
</head>
<body>
  <header>
    <div>
      <div class="brand">MileSnap</div>
      <h1>${e(report.title)}</h1>
    </div>
    <div class="meta">
      ${e(formatDate(report.range.from))} – ${e(formatDate(lastDayOf(report.range)))}<br />
      Generated ${e(report.generatedOn)}
    </div>
  </header>

  <div class="cards">
    <div class="card"><div class="label">Business ${e(unitLabel(unit, 'long'))}</div><div class="value">${e(formatDistance(summary.businessDistanceM, unit, false))}</div></div>
    <div class="card"><div class="label">Mileage deduction</div><div class="value">${m(summary.mileageDeductionMinor)}</div></div>
    <div class="card"><div class="label">Receipt expenses</div><div class="value">${m(summary.receiptsTotalMinor)}</div></div>
  </div>
  <p class="fine">Mileage method: ${e(rateDescription(settings))}. Personal distance in period: ${e(formatDistance(summary.personalDistanceM, unit))}.</p>

  <h2>Mileage log</h2>
  ${
    report.trips.length === 0
      ? '<div class="empty">No trips in this period.</div>'
      : `<table>
    <thead><tr><th>Date</th><th>Route</th><th>Purpose</th><th class="num">Distance</th><th class="num">Deduction</th></tr></thead>
    <tbody>${tripRows}</tbody>
    <tfoot><tr><td colspan="3">Business total (${summary.businessTripCount} trips)</td><td class="num">${e(formatDistance(summary.businessDistanceM, unit))}</td><td class="num">${m(summary.mileageDeductionMinor)}</td></tr></tfoot>
  </table>`
  }

  <h2>Expenses</h2>
  ${
    report.receipts.length === 0
      ? '<div class="empty">No receipts in this period.</div>'
      : `<table>
    <thead><tr><th>Date</th><th>Merchant</th><th>Category</th><th class="num">Amount</th></tr></thead>
    <tbody>${receiptRows}</tbody>
    <tfoot><tr><td colspan="3">Total (${summary.receiptCount} receipts)</td><td class="num">${m(summary.receiptsTotalMinor)}</td></tr></tfoot>
  </table>
  ${otherCurrencyNote}
  <h2>Expenses by category</h2>
  <table class="narrow"><tbody>${categoryRows}</tbody></table>`
  }

  <p class="fine">Prepared from records kept in MileSnap. Figures are a record-keeping aid, not tax advice; confirm rates and eligibility with your accountant or tax authority.</p>
</body>
</html>`;
}
