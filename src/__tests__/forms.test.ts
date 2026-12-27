import {
  amountText,
  checkAmount,
  checkDistance,
  checkMerchant,
  checkReading,
  distanceText,
  numberText,
  parsePercent,
  parseRate,
  reportPeriod,
} from '@/domain/forms';

describe('distance input', () => {
  it('converts a typed distance to metres in the chosen unit', () => {
    expect(checkDistance('10', 'km')).toEqual({ metres: 10_000, error: null });
    expect(checkDistance('1', 'mi').metres).toBeCloseTo(1609.344, 0);
  });

  it('rejects empty, zero and implausible distances', () => {
    expect(checkDistance('', 'mi').error).toBe('Enter the distance in miles');
    expect(checkDistance('0', 'km').error).toBe('Enter the distance in kilometres');
    expect(checkDistance('abc', 'mi').error).not.toBeNull();
    expect(checkDistance('5001', 'mi').error).toMatch(/further than a single trip/);
  });

  it('shows a measured distance the way a person would type it', () => {
    expect(distanceText(0, 'mi')).toBe('');
    expect(distanceText(10_000, 'km')).toBe('10');
    expect(distanceText(1609.344 * 12.5, 'mi')).toBe('12.5');
    expect(distanceText(445, 'mi')).toBe('0.28');
  });

  it('round-trips a GPS distance through the text field', () => {
    const text = distanceText(24_140, 'mi');
    expect(checkDistance(text, 'mi').metres).toBeCloseTo(24_140, -2);
  });
});

describe('receipt input', () => {
  it('reads totals with thousands separators into minor units', () => {
    expect(checkAmount('1,234.50')).toEqual({ minor: 123_450, error: null });
    expect(checkAmount('20')).toEqual({ minor: 2_000, error: null });
  });

  it('rejects missing and oversized totals', () => {
    expect(checkAmount('').error).toBe('Enter the receipt total');
    expect(checkAmount('0').error).toBe('Enter the receipt total');
    expect(checkAmount('1000001').error).toMatch(/too large/);
  });

  it('formats a stored total for editing', () => {
    expect(amountText(123_450)).toBe('1234.50');
    expect(amountText(0)).toBe('');
    expect(amountText(null)).toBe('');
  });

  it('requires a merchant', () => {
    expect(checkMerchant('   ')).toBe('Enter who you paid');
    expect(checkMerchant('Shell')).toBeNull();
  });
});

describe('rates and percentages', () => {
  it('accepts 0 to 100 and nothing else', () => {
    expect(parsePercent('22')).toBe(22);
    expect(parsePercent('20.5')).toBe(20.5);
    expect(parsePercent('100')).toBe(100);
    expect(parsePercent('101')).toBeNull();
    expect(parsePercent('abc')).toBeNull();
    expect(parseRate('0.5')).toBe(0.5);
    expect(parseRate('abc')).toBeNull();
  });

  it('prints numbers without float noise or padding', () => {
    expect(numberText(0.1 + 0.2)).toBe('0.3');
    expect(numberText(22)).toBe('22');
    expect(numberText(0.725)).toBe('0.725');
  });
});

describe('reportPeriod', () => {
  const calendarYear = { month: 1, day: 1 };
  const ukYear = { month: 4, day: 6 };

  it('returns the current month at offset 0', () => {
    const period = reportPeriod('month', 0, '2026-12-25', calendarYear);
    expect(period.label).toBe('December 2026');
    expect(period.title).toBe('December 2026 tax report');
    expect(period.range.from).toBe('2026-12-01');
    expect(period.isLatest).toBe(true);
  });

  it('steps back across a year boundary', () => {
    const period = reportPeriod('month', 12, '2026-12-25', calendarYear);
    expect(period.label).toBe('December 2025');
    expect(period.isLatest).toBe(false);
    expect(reportPeriod('month', 2, '2027-01-10', calendarYear).label).toBe('November 2026');
  });

  it('uses the regional tax year', () => {
    const period = reportPeriod('year', 0, '2026-12-25', ukYear);
    expect(period.range.from).toBe('2026-04-06');
    expect(period.label).toMatch(/^Tax year 2026/);
    expect(reportPeriod('year', 1, '2026-12-25', ukYear).range.from).toBe('2025-04-06');
  });

  it('never goes into the future', () => {
    expect(reportPeriod('month', -3, '2026-12-25', calendarYear).label).toBe('December 2026');
  });
});

describe('odometer readings', () => {
  const others = [
    { date: '2026-05-01', readingM: 12_000_000 },
    { date: '2026-06-01', readingM: 12_500_000 },
  ];
  it('fit between the readings before and after', () => {
    expect(checkReading('12,250', '2026-05-15', 'km', others)).toEqual({ metres: 12_250_000, error: null });
    expect(checkReading('11999', '2026-05-15', 'km', others).error).toContain('12,000 km on 1 May 2026');
    expect(checkReading('12600', '2026-05-15', 'km', others).error).toContain('12,500 km');
    expect(checkReading('12600', '2026-06-01', 'km', others).error).toContain('already a reading');
    expect(checkReading('', '2026-07-01', 'km', []).error).toContain('kilometres');
  });
});
