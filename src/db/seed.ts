import { toIsoDate } from '@/domain/dates';
import type { ReceiptCategory, Settings, TripPurpose } from '@/domain/types';
import { unitToMetres } from '@/domain/units';

import { insertEntry } from './tables';

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toIsoDate(date);
}

const TRIPS: [number, string, string, number, TripPurpose, string][] = [
  [1, 'Home office', 'Riverside Dental (client)', 14.2, 'business', 'Quarterly IT check'],
  [2, 'Riverside Dental', 'Hardware store', 6.8, 'business', 'Picked up cabling'],
  [3, 'Home', 'Gym', 4.1, 'personal', ''],
  [5, 'Home office', 'Northgate Co-working', 22.5, 'business', 'Workshop delivery'],
  [8, 'Home office', 'Airport', 31.0, 'business', 'Client pickup'],
  [11, 'Home', 'Supermarket', 3.3, 'personal', ''],
  [14, 'Home office', 'Maple & Finch Studio', 18.7, 'business', 'On-site install'],
  [19, 'Maple & Finch Studio', 'Print shop', 5.4, 'business', ''],
  [24, 'Home office', 'Harbour Logistics', 41.9, 'business', 'Contract kickoff'],
  [33, 'Home office', 'Riverside Dental (client)', 14.2, 'business', ''],
  [47, 'Home office', 'Trade expo', 63.0, 'business', 'Annual expo'],
  [61, 'Home office', 'Harbour Logistics', 41.9, 'business', 'Site survey'],
];

// Merchant names are invented so screenshots never show a real brand.
const RECEIPTS: [number, string, number, ReceiptCategory, string][] = [
  [1, 'Corner Fuel Stop', 5240, 'fuel', ''],
  [2, 'Northside Hardware', 3789, 'tools', 'Crimping tool'],
  [4, 'Blue Door Cafe', 1865, 'meals', 'Lunch with client'],
  [6, 'Paper & Ink Supply', 4412, 'supplies', 'Printer paper, toner'],
  [9, 'DesignSuite', 5499, 'software', 'Monthly subscription'],
  [13, 'Harbour Fuel', 4810, 'fuel', ''],
  [20, 'Parking - City Centre', 1200, 'tolls', ''],
  [27, 'CodeHost', 2100, 'software', ''],
  [38, 'Office Warehouse', 6730, 'supplies', 'Label maker'],
  [52, 'Ironworks Tools', 8999, 'tools', 'Cordless drill'],
];

/** Sample data for development and store screenshots. Never called in release builds. */
export async function seedSampleData(settings: Settings): Promise<void> {
  // Amounts that look right in rupees.
  const scale = settings.currency === 'INR' ? 40 : 1;
  for (const [ago, from, to, distance, purpose, notes] of TRIPS) {
    await insertEntry('trips', {
      date: daysAgo(ago),
      startLabel: from,
      endLabel: to,
      purpose,
      distanceM: unitToMetres(settings.distanceUnit === 'mi' ? distance : distance * 1.6, settings.distanceUnit),
      durationS: null,
      source: 'manual',
      notes,
      vehicleId: null,
      clientId: null,
    });
  }
  const loan = await insertEntry('loans', {
    direction: 'lent', person: 'Ravi', amountMinor: 12500 * scale, currency: settings.currency, date: daysAgo(40), dueDate: daysAgo(3), notes: 'Phone repair',
  });
  await insertEntry('loanPayments', { loanId: loan.id, date: daysAgo(12), amountMinor: 5000 * scale });
  await insertEntry('loans', {
    direction: 'borrowed', person: 'Meera', amountMinor: 8000 * scale, currency: settings.currency, date: daysAgo(9), dueDate: null, notes: '',
  });
  for (const [ago, merchant, amountMinor, category, notes] of RECEIPTS) {
    await insertEntry('receipts', {
      date: daysAgo(ago),
      merchant,
      amountMinor: amountMinor * scale,
      currency: settings.currency,
      category,
      notes,
      imageFile: null,
      ocrText: null,
      needsReview: false,
      vehicleId: null,
      clientId: null,
      gstNumber: null,
      gstMinor: null,
    });
  }
}
