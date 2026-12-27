/** Indian GST numbers and amounts, read from a bill or typed. */

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SHAPE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** The 15th character is a checksum over the first 14, so most misreadings can be caught. */
function checkCharacter(first14: string): string {
  let sum = 0;
  for (let index = 0; index < 14; index++) {
    const product = ALPHABET.indexOf(first14[index]) * (index % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return ALPHABET[(36 - (sum % 36)) % 36];
}

export function isValidGstNumber(value: string): boolean {
  return SHAPE.test(value) && checkCharacter(value) === value[14];
}

const TO_DIGIT: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };
const TO_LETTER: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '6': 'G', '8': 'B' };
/** What each place holds: d digit, l letter, a either. */
const PLACES = 'ddlllllddddlala';

/** Swaps look-alikes (O and 0, I and 1) where the place decides which it must be. */
function repair(raw: string): string {
  return [...raw]
    .map((char, index) => (PLACES[index] === 'd' ? (TO_DIGIT[char] ?? char) : PLACES[index] === 'l' ? (TO_LETTER[char] ?? char) : char))
    .join('');
}

/** The first valid GST number in the text. On a bill that is the seller's; the buyer's comes later. */
export function findGstNumber(lines: readonly string[]): string | null {
  for (const line of lines) {
    const compact = line.toUpperCase().replace(/[^0-9A-Z]/g, '');
    for (let start = 0; start + 15 <= compact.length; start++) {
      const candidate = repair(compact.slice(start, start + 15));
      if (isValidGstNumber(candidate)) return candidate;
    }
  }
  return null;
}

const DECIMAL = /(?<![\d.,])((?:\d{1,2}(?:,\d{2})*,\d{3}|\d+)\.\d{2})(?!\d)/g;

/** The last amount on a line, ignoring percentages: "CGST @ 9.00% 423.73 38.14" is 38.14. */
function lastAmount(line: string): number | null {
  const amounts = [...line.replace(/\d+(?:\.\d+)?\s*%/g, ' ').matchAll(DECIMAL)];
  const last = amounts[amounts.length - 1];
  return last ? Math.round(Number(last[1].replace(/,/g, '')) * 100) : null;
}

/** GST is at most 40% on top of the price, which is under 30% of the total. */
const MAX_PART_OF_TOTAL = 0.3;

export function findGst(lines: readonly string[], totalMinor: number | null): { gstNumber: string | null; gstMinor: number | null } {
  const sums: Record<'central' | 'state' | 'integrated', number> = { central: 0, state: 0, integrated: 0 };
  let whole = 0;
  for (const line of lines) {
    const amount = lastAmount(line);
    if (amount === null) continue;
    if (/\bc\s*gst\b/i.test(line)) sums.central += amount;
    else if (/\b(s|ut)\s*gst\b/i.test(line)) sums.state += amount;
    else if (/\bi\s*gst\b/i.test(line)) sums.integrated += amount;
    else if (/\b(total\s*(gst|tax)|gst\s*(amount|amt|total)|tax\s*amount)\b/i.test(line)) whole = Math.max(whole, amount);
  }
  // Central and state GST are always equal, so when only one was readable it stands for both.
  const local = sums.central && sums.state ? sums.central + sums.state : 2 * (sums.central + sums.state);
  const gst = local + sums.integrated || whole;
  const believable = gst > 0 && totalMinor !== null && gst <= totalMinor * MAX_PART_OF_TOTAL;
  return { gstNumber: findGstNumber(lines), gstMinor: believable ? gst : null };
}
