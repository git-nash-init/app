import { vehicleCostsFor, type VehicleCosts } from './actualCosts';
import { formatDate, inRange, lastDayOf, type DateRange } from './dates';
import { REGIONS } from './regions';
import { CATEGORY_LABEL, otherCurrencyReceipts, summarise, type PeriodSummary } from './summary';
import { RECEIPT_CATEGORIES, type Client, type Income, type LogBook, type Receipt, type Settings, type Trip } from './types';
import { formatDistance, formatMoney, formatRate, metresToUnit, unitLabel } from './units';
import { worthOf } from './worth';

export interface ReportData {
  title: string;
  range: DateRange;
  settings: Settings;
  summary: PeriodSummary;
  trips: (Trip & { deductionMinor: number; vehicle: string; client: string })[];
  receipts: (Receipt & { client: string })[];
  /** How the vehicle deduction was worked out. Empty unless actual costs are used. */
  vehicleCosts: VehicleCosts[];
  income: Income[];
  incomeMinor: number;
  gstMinor: number;
  /** Set for a claim to one client; null for a tax report. */
  client: Client | null;
  generatedOn: string;
}

export interface ReportOptions {
  clients?: readonly Client[];
  income?: readonly Income[];
  /** Makes a claim for this client: only what is tagged with them, at the rate they pay. */
  client?: Client | null;
}

/** The log as one client sees it: their entries, valued at their rate. */
function forClient(log: LogBook, settings: Settings, client: Client): { log: LogBook; settings: Settings } {
  return {
    log: {
      trips: log.trips.filter((trip) => trip.clientId === client.id),
      receipts: log.receipts.filter((receipt) => receipt.clientId === client.id),
      // Their rate is the same whichever vehicle was driven.
      vehicles: [],
      readings: [],
    },
    settings: { ...settings, rateMode: 'custom', customRate: client.rate ?? 0 },
  };
}

export function buildReport(
  fullLog: LogBook,
  userSettings: Settings,
  range: DateRange,
  title: string,
  generatedOn: string,
  { clients = [], income = [], client = null }: ReportOptions = {}
): ReportData {
  const { log, settings } = client ? forClient(fullLog, userSettings, client) : { log: fullLog, settings: userSettings };
  // Worked out before filtering to the range, because deductions need every trip of the tax year.
  const worth = worthOf(log, settings);
  if (client && client.rate === null) {
    // A client who does not pay for driving pays back fuel as an ordinary expense.
    for (const receipt of log.receipts) if (receipt.currency === settings.currency) worth.receipts.set(receipt.id, receipt.amountMinor);
  }
  const byDate = <T extends { date: string; id: number }>(a: T, b: T) =>
    a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1;
  const nameOf = (list: readonly { id: number; name: string }[], id: number | null) => list.find((item) => item.id === id)?.name ?? '';
  const receipts = log.receipts.filter((receipt) => inRange(receipt.date, range)).sort(byDate);
  const earned = client
    ? []
    : income.filter((entry) => inRange(entry.date, range) && entry.currency === settings.currency).sort(byDate);
  return {
    title,
    range,
    settings,
    summary: summarise(log, settings, range, worth),
    trips: log.trips
      .filter((trip) => inRange(trip.date, range))
      .sort(byDate)
      .map((trip) => ({
        ...trip,
        deductionMinor: worth.trips.get(trip.id) ?? 0,
        vehicle: nameOf(fullLog.vehicles, trip.vehicleId),
        client: nameOf(clients, trip.clientId),
      })),
    receipts: receipts.map((receipt) => ({ ...receipt, client: nameOf(clients, receipt.clientId) })),
    vehicleCosts:
      settings.rateMode === 'actual'
        ? vehicleCostsFor(log, REGIONS[settings.region].taxYearStart, range.from, settings.currency, range)
        : [],
    income: earned,
    incomeMinor: earned.reduce((sum, entry) => sum + entry.amountMinor, 0),
    gstMinor: receipts.reduce((sum, receipt) => sum + (receipt.currency === settings.currency ? (receipt.gstMinor ?? 0) : 0), 0),
    client,
    generatedOn,
  };
}

/** "62.5% for work, by odometer readings" */
export function describeShare(row: VehicleCosts): string {
  if (row.source === 'none') return 'No driving logged yet';
  return `${percentText(row.share)} for work, ${row.source === 'odometer' ? 'by odometer readings' : 'by trips logged'}`;
}

export function percentText(share: number): string {
  return `${Number((share * 100).toFixed(1))}%`;
}

const DEPRECIATION_NOTE =
  'Loss of value (depreciation), loan interest and assets are not included. There is no official rate per km for the self-employed in India. If tax is worked out on a fixed share of income (the presumptive scheme), these costs cannot be claimed as well. Check with a chartered accountant.';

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
  const actual = settings.rateMode === 'actual';
  // Extra columns appear only for people who use them, so a simple log stays a simple sheet.
  const withVehicle = report.trips.some((trip) => trip.vehicle);
  const withClient = !report.client && (report.trips.some((trip) => trip.client) || report.receipts.some((receipt) => receipt.client));
  const withGst = report.receipts.some((receipt) => receipt.gstNumber || receipt.gstMinor);
  const extra = (vehicle: string | null, client: string) => [
    ...(withVehicle && vehicle !== null ? [vehicle] : []),
    ...(withClient ? [client] : []),
  ];

  lines.push(row(['MileSnap report', report.title]));
  lines.push(row(['Period', `${report.range.from} to ${lastDayOf(report.range)}`]));
  lines.push(row(['Currency', settings.currency]));
  lines.push(row(['Generated', report.generatedOn]));
  lines.push('');

  if (report.client) {
    lines.push(row(['Client', report.client.name]));
    lines.push(row([`Total to claim (${settings.currency})`, money(summary.deductibleTotalMinor)]));
    lines.push('');
  }

  if (report.income.length > 0) {
    lines.push(row(['INCOME']));
    lines.push(row(['Date', 'From', 'Amount', 'Currency', 'Notes']));
    for (const entry of report.income) lines.push(row([entry.date, entry.source, money(entry.amountMinor), entry.currency, entry.notes]));
    lines.push(row(['Total income', '', money(report.incomeMinor), settings.currency, '']));
    lines.push('');
  }

  lines.push(row(['MILEAGE']));
  lines.push(row(['Date', 'From', 'To', 'Purpose', `Distance (${unit})`, ...(actual ? [] : [`${report.client ? 'Amount' : 'Deduction'} (${settings.currency})`]), 'Source', 'Notes', ...extra('Vehicle', 'Client')]));
  for (const trip of report.trips) {
    lines.push(
      row([
        trip.date,
        trip.startLabel,
        trip.endLabel,
        trip.purpose === 'business' ? 'Business' : 'Personal',
        metresToUnit(trip.distanceM, unit).toFixed(2),
        ...(actual ? [] : [money(trip.deductionMinor)]),
        trip.source === 'gps' ? 'GPS' : 'Manual',
        trip.notes,
        ...extra(trip.vehicle, trip.client),
      ])
    );
  }
  lines.push(
    row([
      'Total business',
      '',
      '',
      '',
      metresToUnit(summary.businessDistanceM, unit).toFixed(2),
      ...(actual ? [] : [money(summary.mileageDeductionMinor)]),
      '',
      '',
      ...extra('', ''),
    ])
  );
  lines.push('');

  if (actual) {
    lines.push(row(['VEHICLE COSTS']));
    lines.push(row(['Vehicle', 'Fuel', 'Upkeep', `Work distance (${unit})`, `Total distance (${unit})`, 'Work share', 'Based on', `Deductible (${settings.currency})`]));
    for (const cost of report.vehicleCosts) {
      lines.push(
        row([
          cost.vehicle?.name ?? 'Vehicle',
          money(cost.fuelMinor),
          money(cost.upkeepMinor),
          metresToUnit(cost.workM, unit).toFixed(2),
          metresToUnit(cost.totalM, unit).toFixed(2),
          percentText(cost.share),
          cost.source === 'odometer' ? 'Odometer readings' : cost.source === 'logged' ? 'Trips logged' : 'No driving logged',
          money(cost.deductibleMinor),
        ])
      );
    }
    lines.push(row([DEPRECIATION_NOTE]));
    lines.push('');
  }

  lines.push(row(['EXPENSES']));
  lines.push(row(['Date', 'Merchant', 'Category', `Amount`, 'Currency', 'Notes', ...(withGst ? ['GST number', 'GST amount'] : []), ...extra(null, 'Client')]));
  for (const receipt of report.receipts) {
    lines.push(
      row([
        receipt.date,
        receipt.merchant,
        CATEGORY_LABEL[receipt.category],
        money(receipt.amountMinor),
        receipt.currency,
        receipt.notes,
        ...(withGst ? [receipt.gstNumber ?? '', receipt.gstMinor ? money(receipt.gstMinor) : ''] : []),
        ...extra(null, receipt.client),
      ])
    );
  }
  lines.push(row([`Total (${settings.currency})`, '', '', money(summary.receiptsTotalMinor), settings.currency, '', ...(withGst ? ['', money(report.gstMinor)] : []), ...extra(null, '')]));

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

function rateDescription(report: ReportData): string {
  const { settings, client } = report;
  if (client) {
    return client.rate === null ? 'Distance is listed for information only' : `${formatRate(client.rate, settings.currency, settings.distanceUnit)} as agreed with ${client.name}`;
  }
  if (settings.rateMode === 'actual') return 'Actual costs: the work share of fuel and upkeep for the tax year so far';
  const preset = REGIONS[settings.region];
  if (settings.rateMode === 'regional' && preset.schedule) {
    return `${preset.rateName} (${preset.authority} published rates, applied by trip date and vehicle)`;
  }
  return `Custom rate of ${formatRate(settings.customRate, settings.currency, settings.distanceUnit)}`;
}

/** Print-ready HTML for expo-print. Plain tables and system fonts so it renders the same on every WebView. */
export function reportToHtml(report: ReportData): string {
  const { settings, summary } = report;
  const { currency, distanceUnit: unit } = settings;
  const e = escapeHtml;
  const m = (minor: number) => e(formatMoney(minor, currency));
  const actual = settings.rateMode === 'actual';
  const notes = (...parts: string[]) => {
    const text = parts.filter(Boolean).join(' · ');
    return text ? `<div class="note">${e(text)}</div>` : '';
  };

  const tripRows = report.trips
    .map(
      (trip) => `<tr>
        <td>${e(formatDate(trip.date))}</td>
        <td>${e([trip.startLabel, trip.endLabel].filter(Boolean).join(' → ') || '—')}${notes(trip.vehicle, report.client ? '' : trip.client, trip.notes)}</td>
        <td>${trip.purpose === 'business' ? 'Business' : 'Personal'}</td>
        <td class="num">${e(formatDistance(trip.distanceM, unit))}</td>
        ${actual ? '' : `<td class="num">${trip.purpose === 'business' ? m(trip.deductionMinor) : '—'}</td>`}
      </tr>`
    )
    .join('');

  const receiptRows = report.receipts
    .map(
      (receipt) => `<tr>
        <td>${e(formatDate(receipt.date))}</td>
        <td>${e(receipt.merchant || '—')}${notes(
          report.client ? '' : receipt.client,
          receipt.gstNumber ? `GST ${receipt.gstNumber}` : '',
          receipt.gstMinor ? `includes ${formatMoney(receipt.gstMinor, receipt.currency)} GST` : '',
          receipt.notes
        )}</td>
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
      ? `<p class="fine">${otherCurrencyReceipts(summary.otherCurrencyReceiptCount)} listed but not included in the totals.</p>`
      : '';

  const costRows = report.vehicleCosts
    .map(
      (cost) => `<tr>
        <td>${e(cost.vehicle?.name ?? 'Vehicle')}</td>
        <td class="num">${m(cost.fuelMinor)}</td>
        <td class="num">${m(cost.upkeepMinor)}</td>
        <td>${e(describeShare(cost))}<div class="note">${e(`${formatDistance(cost.workM, unit)} of ${formatDistance(cost.totalM, unit)} for work`)}</div></td>
        <td class="num">${m(cost.deductibleMinor)}</td>
      </tr>`
    )
    .join('');
  const incomeRows = report.income
    .map(
      (entry) => `<tr>
        <td>${e(formatDate(entry.date))}</td>
        <td>${e(entry.source || '—')}${notes(entry.notes)}</td>
        <td class="num">${m(entry.amountMinor)}</td>
      </tr>`
    )
    .join('');
  const drivingLabel = report.client ? 'Driving' : actual ? 'Vehicle costs, work share' : 'Mileage deduction';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${e(report.title)}</title>
<style>
  @page { margin: 18mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Overpass, -apple-system, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: #111111; font-size: 11px; line-height: 1.45; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 6px solid #FFED00; padding-bottom: 10px; margin-bottom: 16px; }
  h1 { font-size: 20px; font-weight: 500; margin: 0; letter-spacing: 0.1px; }
  h2 { font-size: 13px; font-weight: 800; margin: 22px 0 8px; color: #111111; }
  .brand { font-weight: 800; color: #111111; font-size: 13px; }
  .meta { color: #4A4A46; text-align: right; }
  .cards { display: flex; gap: 10px; }
  .card { flex: 1; background: #F4F4F1; border-top: 4px solid #111111; padding: 10px 12px; }
  .card .label { color: #4A4A46; font-size: 10px;  }
  .card .value { font-size: 17px; font-weight: 600; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; font-weight: 600;  color: #4A4A46; border-bottom: 1px solid #111111; padding: 6px 6px; }
  td { padding: 6px 6px; border-bottom: 1px solid #DCDCD6; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  tfoot td { font-weight: 600; border-top: 1px solid #111111; border-bottom: none; }
  .note { color: #666661; font-size: 10px; }
  .fine { color: #666661; font-size: 10px; margin-top: 8px; }
  .narrow { width: 50%; }
  .total { background: #FFED00; }
  .empty { color: #666661; padding: 10px 0; }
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
    <div class="card"><div class="label">${e(drivingLabel)}</div><div class="value">${m(summary.mileageDeductionMinor)}</div></div>
    <div class="card"><div class="label">Receipt expenses</div><div class="value">${m(summary.receiptsTotalMinor)}</div></div>
    ${report.client ? `<div class="card total"><div class="label">Total to claim</div><div class="value">${m(summary.deductibleTotalMinor)}</div></div>` : ''}
    ${report.income.length > 0 ? `<div class="card"><div class="label">Income</div><div class="value">${m(report.incomeMinor)}</div></div>` : ''}
  </div>
  <p class="fine">Mileage method: ${e(rateDescription(report))}.${report.client ? '' : ` Personal distance in period: ${e(formatDistance(summary.personalDistanceM, unit))}.`}${
    report.client?.rate != null && summary.vehicleCostsMinor > 0 ? ' Fuel and upkeep receipts are listed but not claimed, because the rate covers them.' : ''
  }</p>

  ${
    report.income.length > 0
      ? `<h2>Income</h2>
  <table>
    <thead><tr><th>Date</th><th>From</th><th class="num">Amount</th></tr></thead>
    <tbody>${incomeRows}</tbody>
    <tfoot><tr><td colspan="2">Total income</td><td class="num">${m(report.incomeMinor)}</td></tr></tfoot>
  </table>`
      : ''
  }

  <h2>Mileage log</h2>
  ${
    report.trips.length === 0
      ? '<div class="empty">No trips in this period.</div>'
      : `<table>
    <thead><tr><th>Date</th><th>Route</th><th>Purpose</th><th class="num">Distance</th>${actual ? '' : `<th class="num">${report.client ? 'Amount' : 'Deduction'}</th>`}</tr></thead>
    <tbody>${tripRows}</tbody>
    <tfoot><tr><td colspan="3">Business total (${summary.businessTripCount} trips)</td><td class="num">${e(formatDistance(summary.businessDistanceM, unit))}</td>${actual ? '' : `<td class="num">${m(summary.mileageDeductionMinor)}</td>`}</tr></tfoot>
  </table>`
  }
  ${
    actual
      ? `<h2>Vehicle costs</h2>
  <table>
    <thead><tr><th>Vehicle</th><th class="num">Fuel</th><th class="num">Upkeep</th><th>Work share</th><th class="num">Deductible</th></tr></thead>
    <tbody>${costRows}</tbody>
    <tfoot><tr><td colspan="4">Work share of vehicle costs</td><td class="num">${m(summary.mileageDeductionMinor)}</td></tr></tfoot>
  </table>
  <p class="fine">${e(DEPRECIATION_NOTE)}</p>`
      : ''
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
  ${report.gstMinor > 0 ? `<p class="fine">GST shown on these receipts: ${m(report.gstMinor)}. Whether it can be claimed depends on your registration.</p>` : ''}
  <h2>Expenses by category</h2>
  <table class="narrow"><tbody>${categoryRows}</tbody></table>`
  }

  <p class="fine">Prepared from records kept in MileSnap. Figures are a record-keeping aid, not tax advice; ${report.client ? 'check them before sending.' : 'confirm rates and eligibility with your accountant or tax authority.'}</p>
</body>
</html>`;
}
