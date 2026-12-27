import type { Client, Income, Loan, LoanPayment, OdometerReading, Receipt, Trip, Vehicle } from '@/domain/types';
import { unitToMetres } from '@/domain/units';

/** Short ways to make entries in tests. Not imported by the app. */
let nextId = 1;
const row = () => {
  const id = nextId++;
  return { id, uuid: `uuid-${id}`, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };
};

export const km = (value: number) => unitToMetres(value, 'km');
export const mi = (value: number) => unitToMetres(value, 'mi');

export const aTrip = (date: string, distanceM: number, extra: Partial<Trip> = {}): Trip => ({
  ...row(), date, startLabel: 'Home', endLabel: 'Client', purpose: 'business', distanceM, durationS: null,
  source: 'manual', notes: '', vehicleId: null, clientId: null, ...extra,
});

export const aReceipt = (date: string, amountMinor: number, category: Receipt['category'], extra: Partial<Receipt> = {}): Receipt => ({
  ...row(), date, merchant: 'Shop', amountMinor, currency: 'INR', category, notes: '', imageFile: null, ocrText: null,
  needsReview: false, vehicleId: null, clientId: null, gstNumber: null, gstMinor: null, ...extra,
});

export const aVehicle = (kind: Vehicle['kind'], extra: Partial<Vehicle> = {}): Vehicle => ({
  ...row(), name: kind, kind, ownRate: null, isDefault: false, retired: false, ...extra,
});

export const aReading = (vehicleId: number, date: string, readingM: number): OdometerReading => ({ ...row(), vehicleId, date, readingM });

export const aClient = (name: string, rate: number | null = null): Client => ({ ...row(), name, rate, retired: false });

export const aLoan = (person: string, amountMinor: number, extra: Partial<Loan> = {}): Loan => ({
  ...row(), direction: 'lent', person, amountMinor, currency: 'INR', date: '2026-12-01', dueDate: null, notes: '', ...extra,
});

export const aRepayment = (loanId: number, amountMinor: number, date = '2026-12-10'): LoanPayment => ({ ...row(), loanId, date, amountMinor });

export const anIncome = (date: string, amountMinor: number, extra: Partial<Income> = {}): Income => ({
  ...row(), date, source: 'Client', amountMinor, currency: 'INR', clientId: null, notes: '', ...extra,
});
