import { isoFromParts, isValidIsoDate } from './dates';
import type { IsoDate, ReceiptCategory, RegionCode } from './types';

/** One recognised text line. `y`/`height` (image pixels) let amounts be matched to labels on the same row. */
export interface OcrLine {
  text: string;
  y?: number;
  height?: number;
}

export interface ParsedReceipt {
  merchant: string | null;
  date: IsoDate | null;
  totalMinor: number | null;
  category: ReceiptCategory | null;
}

// 1,234.56 · 1.234,56 · 1 234,56 · 12.50 — always two decimals, optional currency marker.
const AMOUNT = /(?<![\d.,])(?:\d{1,3}(?:[ ,.]\d{3})+|\d+)[.,]\d{2}(?![\d])/g;

function amountsIn(text: string): number[] {
  // OCR often reads "$ 12 . 50" with stray spaces around the separator.
  const tidy = text.replace(/(\d)\s*([.,])\s*(\d{2})(?!\d)/g, '$1$2$3');
  const found: number[] = [];
  for (const match of tidy.matchAll(AMOUNT)) {
    const raw = match[0];
    const whole = raw.slice(0, -3).replace(/[ ,.]/g, '');
    const minor = Number(whole) * 100 + Number(raw.slice(-2));
    if (Number.isFinite(minor)) found.push(minor);
  }
  return found;
}

// Ordered strongest first. A higher-ranked label always wins over a lower one.
const TOTAL_LABELS: RegExp[] = [
  /\b(grand\s*total|total\s*due|amount\s*due|balance\s*due|total\s*to\s*pay|amount\s*paid|total\s*paid)\b/i,
  /\btotal\b/i,
  /\b(amount|balance|payment|charged?)\b/i,
];
const NOT_A_TOTAL = /\b(sub\s*-?\s*total|total\s*(tax|vat|gst|hst|savings?|discount|items?|qty|points)|tax\s*total|items?\s*total)\b/i;
const TENDER = /\b(cash|change|tendered|visa|mastercard|amex|debit|credit|card)\b/i;

function findTotal(lines: readonly OcrLine[]): number | null {
  for (const label of TOTAL_LABELS) {
    const candidates: number[] = [];
    lines.forEach((line, index) => {
      if (!label.test(line.text) || NOT_A_TOTAL.test(line.text)) return;
      const sameLine = amountsIn(line.text);
      if (sameLine.length > 0) {
        candidates.push(Math.max(...sameLine));
        return;
      }
      const neighbour = amountOnSameRow(lines, index) ?? amountOnNextLine(lines, index);
      if (neighbour !== null) candidates.push(neighbour);
    });
    // Several "total" rows (e.g. before and after tax): the largest is what was paid.
    if (candidates.length > 0) return Math.max(...candidates);
  }

  // No label recognised: fall back to the largest amount that is not cash tendered or change.
  const all = lines.filter((line) => !TENDER.test(line.text)).flatMap((line) => amountsIn(line.text));
  return all.length > 0 ? Math.max(...all) : null;
}

/** ML Kit frequently splits "TOTAL" and "23.40" into separate lines at the same height. */
function amountOnSameRow(lines: readonly OcrLine[], index: number): number | null {
  const label = lines[index];
  if (label.y === undefined || label.height === undefined) return null;
  const centre = label.y + label.height / 2;
  let best: { distance: number; amount: number } | null = null;
  lines.forEach((line, i) => {
    if (i === index || line.y === undefined || line.height === undefined) return;
    const distance = Math.abs(line.y + line.height / 2 - centre);
    if (distance > Math.max(label.height!, line.height) * 0.6) return;
    const amounts = amountsIn(line.text);
    if (amounts.length === 0) return;
    if (!best || distance < best.distance) best = { distance, amount: Math.max(...amounts) };
  });
  return best ? (best as { amount: number }).amount : null;
}

function amountOnNextLine(lines: readonly OcrLine[], index: number): number | null {
  const next = lines[index + 1];
  if (!next || /[a-z]{4,}/i.test(next.text.replace(/\b(usd|cad|gbp|eur|aud|inr)\b/gi, ''))) return null;
  const amounts = amountsIn(next.text);
  return amounts.length > 0 ? Math.max(...amounts) : null;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function fullYear(year: number): number {
  return year < 100 ? 2000 + year : year;
}

function plausible(year: number, month: number, day: number, today: IsoDate): IsoDate | null {
  const iso = isoFromParts(year, month, day);
  if (!isValidIsoDate(iso)) return null;
  const currentYear = Number(today.slice(0, 4));
  if (year < currentYear - 10) return null;
  // Receipts are never from the future; a future date means the day/month order was guessed wrong.
  return iso <= today ? iso : null;
}

function findDate(lines: readonly OcrLine[], region: RegionCode, today: IsoDate): IsoDate | null {
  for (const { text } of lines) {
    const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
    if (iso) {
      const date = plausible(Number(iso[1]), Number(iso[2]), Number(iso[3]), today);
      if (date) return date;
    }

    const dayMonthName = /\b(\d{1,2})(?:st|nd|rd|th)?[\s\-./]*([a-z]{3})[a-z]*\.?[\s\-./,]*(\d{4}|\d{2})\b/i.exec(text);
    if (dayMonthName && MONTH_INDEX[dayMonthName[2].toLowerCase()]) {
      const date = plausible(
        fullYear(Number(dayMonthName[3])),
        MONTH_INDEX[dayMonthName[2].toLowerCase()],
        Number(dayMonthName[1]),
        today
      );
      if (date) return date;
    }

    const monthNameDay = /\b([a-z]{3})[a-z]*\.?\s*(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})\b/i.exec(text);
    if (monthNameDay && MONTH_INDEX[monthNameDay[1].toLowerCase()]) {
      const date = plausible(
        Number(monthNameDay[3]),
        MONTH_INDEX[monthNameDay[1].toLowerCase()],
        Number(monthNameDay[2]),
        today
      );
      if (date) return date;
    }

    const numeric = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(text);
    if (numeric) {
      const a = Number(numeric[1]);
      const b = Number(numeric[2]);
      const year = fullYear(Number(numeric[3]));
      // Unambiguous when one part cannot be a month; otherwise follow the regional convention.
      const monthFirst = a > 12 ? false : b > 12 ? true : region === 'US' || region === 'CA';
      const preferred = monthFirst ? plausible(year, a, b, today) : plausible(year, b, a, today);
      const date = preferred ?? (monthFirst ? plausible(year, b, a, today) : plausible(year, a, b, today));
      if (date) return date;
    }
  }
  return null;
}

const NOISE = /\b(receipt|invoice|welcome|thank|thanks|customer|copy|order|tel|phone|fax|www|http|vat|gst|hst|tax|date|time|cashier|server|table|store\s*#?\d|terminal)\b/i;

function titleCase(text: string): string {
  const letters = text.replace(/[^a-z]/gi, '');
  const isShouting = letters.length > 0 && letters === letters.toUpperCase();
  if (!isShouting) return text;
  return text.toLowerCase().replace(/(^|[\s\-&/'])([a-z])/g, (_, lead: string, char: string) => lead + char.toUpperCase());
}

function findMerchant(lines: readonly OcrLine[]): string | null {
  // The merchant is almost always in the header, before any prices appear.
  for (const { text } of lines.slice(0, 8)) {
    const candidate = text.replace(/\s+/g, ' ').replace(/^[^a-z0-9]+|[^a-z0-9.!')]+$/gi, '').trim();
    const letters = candidate.replace(/[^a-z]/gi, '').length;
    if (letters < 3 || letters / candidate.length < 0.6) continue;
    if (NOISE.test(candidate) || amountsIn(candidate).length > 0) continue;
    return titleCase(candidate).slice(0, 60);
  }
  return null;
}

const CATEGORY_HINTS: [ReceiptCategory, RegExp][] = [
  ['fuel', /\b(fuel|gas(oline)?|petrol|diesel|unleaded|litres?|liters?|gallons?|pump|shell|chevron|exxon|esso|texaco|petro-?canada|mobil|sunoco|\bbp\b)\b/i],
  ['meals', /\b(restaurant|cafe|café|coffee|diner|grill|pizza|burger|kitchen|bistro|bakery|starbucks|mcdonald|subway|tim hortons|greggs|pret|server|gratuity|tip)\b/i],
  ['software', /\b(software|subscription|license|licence|saas|adobe|microsoft|google workspace|github|dropbox|app store|hosting|domain)\b/i],
  ['tools', /\b(hardware|tools?|drill|saw|home depot|lowe'?s|screwfix|toolstation|canadian tire|harbor freight|b&q)\b/i],
  ['supplies', /\b(office|stationery|supplies|staples|paper|ink|toner|printer|packaging|ryman)\b/i],
];

function guessCategory(text: string): ReceiptCategory | null {
  for (const [category, pattern] of CATEGORY_HINTS) if (pattern.test(text)) return category;
  return null;
}

/**
 * Best-effort extraction from OCR output. Every field can be null; the user always
 * confirms the values in the receipt form before they are saved as final.
 */
export function parseReceipt(lines: readonly OcrLine[], region: RegionCode, today: IsoDate): ParsedReceipt {
  const clean = lines.map((line) => ({ ...line, text: line.text.trim() })).filter((line) => line.text.length > 0);
  return {
    merchant: findMerchant(clean),
    date: findDate(clean, region, today),
    totalMinor: findTotal(clean),
    category: guessCategory(clean.map((line) => line.text).join('\n')),
  };
}
