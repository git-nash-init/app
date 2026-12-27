import { findGstNumber, isValidGstNumber } from '@/domain/gst';
import { parseReceipt, type OcrLine } from '@/domain/ocrParse';

const read = (text: string) => parseReceipt(text.split('\n').map((line): OcrLine => ({ text: line })), 'IN', '2026-12-24');

// Made-up shops. The GST numbers have correct check characters but belong to nobody in particular.
describe('Indian bills', () => {
  it('reads a petrol pump slip with whole and decimal rupees', () => {
    expect(
      read(`INDIAN OIL
Shree Filling Station
Bill No: 004512
Date: 03/12/26 09:41
Product: PETROL
Rate(Rs/L): 105.41
Volume(L): 4.74
Amount(Rs): 500.00`)
    ).toMatchObject({ merchant: 'Indian Oil', date: '2026-12-03', totalMinor: 50000, category: 'fuel' });
  });

  it('reads a restaurant bill with GST split in two', () => {
    expect(
      read(`UDUPI SAGAR
GSTIN: 27AAPFU0939F1ZV
TAX INVOICE
Date 21-11-2026
Masala Dosa 2 120.00 240.00
Filter Coffee 2 40.00 80.00
Sub Total 320.00
CGST @2.5% 8.00
SGST @2.5% 8.00
Round Off 0.00
Grand Total 336.00
UPI 336.00`)
    ).toEqual({ merchant: 'Udupi Sagar', date: '2026-11-21', totalMinor: 33600, category: 'meals', gstNumber: '27AAPFU0939F1ZV', gstMinor: 1600 });
  });

  it('reads lakh grouping, whole rupees and the /- ending', () => {
    expect(read('Sharma Motors Garage\nEngine rebuild\nTotal 1,25,000.00').totalMinor).toBe(12500000);
    expect(read('Sharma Tyres\nPuncture\nTotal Rs. 1,25,000').totalMinor).toBe(12500000);
    expect(read('Sharma Tyres\nPuncture repair\n150/-')).toMatchObject({ totalMinor: 15000, category: 'upkeep' });
    expect(read('Raju Stationery\nTotal ₹500').totalMinor).toBe(50000);
    expect(read('Raju Stationery\nNet Payable 1240').totalMinor).toBe(124000);
  });

  it('does not take phone numbers, quantities or percentages for amounts', () => {
    expect(read('Raju Stationery\nMob 9876543210\nQty 12').totalMinor).toBeNull();
    expect(read('Raju Stationery\nTotal Qty 12\nTotal 340').totalMinor).toBe(34000);
    expect(read('Raju Stationery\nTotal 18%').totalMinor).toBeNull();
  });

  it('knows toll and parking slips', () => {
    expect(read('NHAI Toll Plaza\nFASTag\nAmount Rs 85')).toMatchObject({ totalMinor: 8500, category: 'tolls' });
  });

  it('reads interstate GST, one readable half, and rejects an impossible amount', () => {
    expect(read('Tech Store\nIGST 18% 1,800.00\nTotal 11,800.00').gstMinor).toBe(180000);
    expect(read('Tech Store\nCGST 9% 90.00\nTotal 1,180.00').gstMinor).toBe(18000);
    expect(read('Tech Store\nCGST 9% 1,000.00 90.00\nSGST 9% 1,000.00 90.00\nTotal 1,180.00').gstMinor).toBe(18000);
    expect(read('Tech Store\nIGST 900.00\nTotal 1,000.00').gstMinor).toBeNull();
  });

  it('leaves other countries as they were', () => {
    const uk = parseReceipt([{ text: 'Shop' }, { text: 'Total 500' }], 'GB', '2026-12-24');
    expect(uk).toMatchObject({ totalMinor: null, gstNumber: null, gstMinor: null });
  });
});

describe('GST numbers', () => {
  it('checks the last character', () => {
    expect(isValidGstNumber('27AAPFU0939F1ZV')).toBe(true);
    expect(isValidGstNumber('27AAPFU0939F1ZW')).toBe(false);
    expect(isValidGstNumber('27AAPFU0938F1ZV')).toBe(false);
    expect(isValidGstNumber('')).toBe(false);
  });

  it('repairs look-alike letters and digits', () => {
    expect(findGstNumber(['GSTIN : 27AAPFUO939F1ZV'])).toBe('27AAPFU0939F1ZV');
    expect(findGstNumber(['GST No 27 AAPFU 0939F 1ZV'])).toBe('27AAPFU0939F1ZV');
    expect(findGstNumber(['Invoice 12345'])).toBeNull();
  });
});
