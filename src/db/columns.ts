import type { Client, Income, InputOf, Loan, LoanPayment, OdometerReading, Place, Receipt, SavedTrip, Trip, Vehicle } from '@/domain/types';

/** Every kind of entry the user can make, by the name of its table. */
export interface Entries {
  vehicles: Vehicle;
  readings: OdometerReading;
  clients: Client;
  places: Place;
  savedTrips: SavedTrip;
  trips: Trip;
  receipts: Receipt;
  income: Income;
  loans: Loan;
  loanPayments: LoanPayment;
}
export type EntryKind = keyof Entries;

/** Adding "?" allows null. */
export type ColumnType = 'text' | 'int' | 'real' | 'bool' | 'text?' | 'int?' | 'real?';
export interface TableSpec {
  table: string;
  /** Field name in the app to [column, type]. */
  columns: Record<string, readonly [column: string, type: ColumnType]>;
}

type Columns<T extends { id: number; uuid: string; createdAt: string; updatedAt: string }> = {
  table: string;
  columns: { [K in keyof InputOf<T>]-?: readonly [string, ColumnType] };
};

/** Listed so that a table comes after the ones it refers to. */
export const TABLES: { [K in EntryKind]: Columns<Entries[K]> } = {
  vehicles: {
    table: 'vehicles',
    columns: {
      name: ['name', 'text'],
      kind: ['kind', 'text'],
      ownRate: ['own_rate', 'real?'],
      isDefault: ['is_default', 'bool'],
      retired: ['retired', 'bool'],
    },
  },
  readings: {
    table: 'odometer_readings',
    columns: { vehicleId: ['vehicle_id', 'int'], date: ['date', 'text'], readingM: ['reading_m', 'int'] },
  },
  clients: {
    table: 'clients',
    columns: { name: ['name', 'text'], rate: ['rate', 'real?'], retired: ['retired', 'bool'] },
  },
  places: { table: 'places', columns: { name: ['name', 'text'] } },
  savedTrips: {
    table: 'saved_trips',
    columns: {
      startLabel: ['start_label', 'text'],
      endLabel: ['end_label', 'text'],
      purpose: ['purpose', 'text'],
      distanceM: ['distance_m', 'int'],
      vehicleId: ['vehicle_id', 'int?'],
      clientId: ['client_id', 'int?'],
      notes: ['notes', 'text'],
    },
  },
  trips: {
    table: 'trips',
    columns: {
      date: ['date', 'text'],
      startLabel: ['start_label', 'text'],
      endLabel: ['end_label', 'text'],
      purpose: ['purpose', 'text'],
      distanceM: ['distance_m', 'int'],
      durationS: ['duration_s', 'int?'],
      source: ['source', 'text'],
      notes: ['notes', 'text'],
      vehicleId: ['vehicle_id', 'int?'],
      clientId: ['client_id', 'int?'],
    },
  },
  receipts: {
    table: 'receipts',
    columns: {
      date: ['date', 'text'],
      merchant: ['merchant', 'text'],
      amountMinor: ['amount_minor', 'int'],
      currency: ['currency', 'text'],
      category: ['category', 'text'],
      notes: ['notes', 'text'],
      imageFile: ['image_uri', 'text?'],
      ocrText: ['ocr_text', 'text?'],
      needsReview: ['needs_review', 'bool'],
      vehicleId: ['vehicle_id', 'int?'],
      clientId: ['client_id', 'int?'],
      gstNumber: ['gst_number', 'text?'],
      gstMinor: ['gst_minor', 'int?'],
    },
  },
  income: {
    table: 'income',
    columns: {
      date: ['date', 'text'],
      source: ['source', 'text'],
      amountMinor: ['amount_minor', 'int'],
      currency: ['currency', 'text'],
      clientId: ['client_id', 'int?'],
      notes: ['notes', 'text'],
    },
  },
  loans: {
    table: 'loans',
    columns: {
      direction: ['direction', 'text'],
      person: ['person', 'text'],
      amountMinor: ['amount_minor', 'int'],
      currency: ['currency', 'text'],
      date: ['date', 'text'],
      dueDate: ['due_date', 'text?'],
      notes: ['notes', 'text'],
    },
  },
  loanPayments: {
    table: 'loan_payments',
    columns: { loanId: ['loan_id', 'int'], date: ['date', 'text'], amountMinor: ['amount_minor', 'int'] },
  },
};

export const ENTRY_KINDS = Object.keys(TABLES) as EntryKind[];
