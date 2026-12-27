import { parseReceipt, type OcrLine } from '@/domain/ocrParse';

const lines = (text: string): OcrLine[] => text.split('\n').map((t) => ({ text: t }));
const TODAY = '2026-12-24';

describe('parseReceipt', () => {
  it('reads a typical US fuel receipt', () => {
    const result = parseReceipt(
      lines(`SHELL
1200 MAIN ST
AUSTIN TX 78701
12/03/2026 14:22
PUMP 04 UNLEADED
GALLONS 11.204
SUBTOTAL 38.20
TAX 0.00
TOTAL $38.20
VISA ****1234 38.20`),
      'US',
      TODAY
    );
    expect(result).toMatchObject({ merchant: 'Shell', date: '2026-12-03', totalMinor: 3820, category: 'fuel' });
  });

  it('reads day-first dates and pound totals for the UK', () => {
    const result = parseReceipt(
      lines(`Pret A Manger
VAT No 123 4567 89
03/12/2026 08:15
Flat White 3.45
Croissant 2.50
Total £5.95
Card 5.95`),
      'GB',
      TODAY
    );
    expect(result).toMatchObject({ merchant: 'Pret A Manger', date: '2026-12-03', totalMinor: 595, category: 'meals' });
  });

  it('prefers the grand total over subtotal and cash tendered', () => {
    const result = parseReceipt(
      lines(`HOME DEPOT
Sub Total 84.97
HST 13% 11.05
GRAND TOTAL 96.02
CASH 100.00
CHANGE 3.98`),
      'CA',
      TODAY
    );
    expect(result.totalMinor).toBe(9602);
    expect(result.category).toBe('tools');
  });

  it('matches a label to an amount on the same row when OCR splits them', () => {
    const split: OcrLine[] = [
      { text: 'Staples', y: 10, height: 20 },
      { text: 'Paper A4', y: 100, height: 20 },
      { text: '12.99', y: 101, height: 20 },
      { text: 'Total', y: 200, height: 20 },
      { text: 'Thank you for shopping', y: 260, height: 20 },
      { text: '14.68', y: 203, height: 20 },
    ];
    expect(parseReceipt(split, 'US', TODAY)).toMatchObject({ merchant: 'Staples', totalMinor: 1468, category: 'supplies' });
  });

  it('handles European decimal commas and thousands separators', () => {
    expect(parseReceipt(lines('Bürobedarf Müller\nSumme\nTotal 1.234,50'), 'OTHER', TODAY).totalMinor).toBe(123450);
    expect(parseReceipt(lines('Apple Store\nTotal 2,499.00'), 'US', TODAY).totalMinor).toBe(249900);
  });

  it('reads written month names', () => {
    expect(parseReceipt(lines('Cafe Nero\n3 Dec 2026\nTotal 4.20'), 'GB', TODAY).date).toBe('2026-12-03');
    expect(parseReceipt(lines('Cafe Nero\nDecember 3, 2026\nTotal 4.20'), 'US', TODAY).date).toBe('2026-12-03');
    expect(parseReceipt(lines('Cafe Nero\n2026-12-03\nTotal 4.20'), 'US', TODAY).date).toBe('2026-12-03');
  });

  it('never returns a future date', () => {
    // Day-first reading (12 Nov) is in the past, so it is kept.
    expect(parseReceipt(lines('Shop\n12/11/2026\nTotal 1.00'), 'GB', '2026-11-20').date).toBe('2026-11-12');
    // 30 Dec is after "today" and 30 cannot be a month, so there is no valid reading.
    expect(parseReceipt(lines('Shop\n12/30/2026\nTotal 1.00'), 'US', '2026-12-24').date).toBeNull();
    // US reading (5 Nov) is in the future relative to today; the day-first reading (11 May) is used instead.
    expect(parseReceipt(lines('Shop\n11/05/2026\nTotal 1.00'), 'US', '2026-06-01').date).toBe('2026-05-11');
  });

  it('falls back to the largest amount when no total label is found', () => {
    expect(parseReceipt(lines('Corner Store\nMilk 2.49\nBread 3.10\n5.59'), 'US', TODAY).totalMinor).toBe(559);
  });

  it('returns nulls for unreadable input instead of guessing', () => {
    expect(parseReceipt(lines('....\n###\n12'), 'US', TODAY)).toEqual({
      merchant: null,
      date: null,
      totalMinor: null,
      category: null,
      gstNumber: null,
      gstMinor: null,
    });
    expect(parseReceipt([], 'US', TODAY).totalMinor).toBeNull();
  });
});
