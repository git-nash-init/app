export type RegionCode = 'US' | 'GB' | 'CA' | 'IN' | 'OTHER';
export type CurrencyCode = 'USD' | 'GBP' | 'CAD' | 'EUR' | 'INR' | 'AUD';
export type DistanceUnit = 'mi' | 'km';
export type TripPurpose = 'business' | 'personal';
export type TripSource = 'manual' | 'gps';
/**
 * How business driving is valued.
 * regional: the authority's published rate. custom: the user's own rate per mile or km.
 * actual: the work share of real fuel and upkeep costs.
 */
export type RateMode = 'regional' | 'custom' | 'actual';

export const VEHICLE_KINDS = ['car', 'motorbike', 'van', 'bicycle'] as const;
export type VehicleKind = (typeof VEHICLE_KINDS)[number];

export const RECEIPT_CATEGORIES = ['fuel', 'upkeep', 'tolls', 'meals', 'tools', 'supplies', 'software', 'other'] as const;
export type ReceiptCategory = (typeof RECEIPT_CATEGORIES)[number];

/** Costs of running the vehicle. A rate per mile or km already covers them. */
export const VEHICLE_COSTS: readonly ReceiptCategory[] = ['fuel', 'upkeep'];

export const CURRENCIES: readonly CurrencyCode[] = ['USD', 'GBP', 'CAD', 'EUR', 'INR', 'AUD'];

/** A calendar date in the user's local time, always `YYYY-MM-DD`. Sorts lexicographically. */
export type IsoDate = string;

export interface Trip {
  id: number;
  uuid: string;
  date: IsoDate;
  startLabel: string;
  endLabel: string;
  purpose: TripPurpose;
  /** Distance in metres. Display units are a presentation concern. */
  distanceM: number;
  durationS: number | null;
  source: TripSource;
  notes: string;
  vehicleId: number | null;
  clientId: number | null;
  createdAt: string;
  updatedAt: string;
}

export type TripInput = Omit<Trip, 'id' | 'uuid' | 'createdAt' | 'updatedAt'>;

export interface Receipt {
  id: number;
  uuid: string;
  date: IsoDate;
  merchant: string;
  /** Amount in minor units (cents, pence). */
  amountMinor: number;
  currency: CurrencyCode;
  category: ReceiptCategory;
  notes: string;
  /** File name of the photo inside the app's receipts folder. The folder itself can move when the app updates. */
  imageFile: string | null;
  ocrText: string | null;
  /** True for batch-imported receipts whose OCR values nobody has confirmed yet. */
  needsReview: boolean;
  vehicleId: number | null;
  clientId: number | null;
  /** The supplier's GST number and the GST included in the total. Used in India only. */
  gstNumber: string | null;
  gstMinor: number | null;
  createdAt: string;
  updatedAt: string;
}

export type ReceiptInput = Omit<Receipt, 'id' | 'uuid' | 'createdAt' | 'updatedAt'>;

interface Row {
  id: number;
  uuid: string;
  createdAt: string;
  updatedAt: string;
}

/** What the user fills in, without the columns the database adds. */
export type InputOf<T extends Row> = Omit<T, keyof Row>;

export interface Vehicle extends Row {
  name: string;
  kind: VehicleKind;
  /** The user's own rate for this vehicle, in currency per distance unit. Null: the general setting applies. */
  ownRate: number | null;
  /** Filled in on new trips. Exactly one vehicle in use has it. */
  isDefault: boolean;
  /** No longer offered on new trips, but kept because past entries use it. */
  retired: boolean;
}

export interface OdometerReading extends Row {
  vehicleId: number;
  date: IsoDate;
  /** Metres, like every distance. */
  readingM: number;
}

export interface Client extends Row {
  name: string;
  /** What this client pays per mile or km. Null when they do not pay for driving. */
  rate: number | null;
  retired: boolean;
}

export interface SavedTrip extends Row {
  startLabel: string;
  endLabel: string;
  purpose: TripPurpose;
  distanceM: number;
  vehicleId: number | null;
  clientId: number | null;
  notes: string;
}

export interface Place extends Row {
  name: string;
}

export interface Income extends Row {
  date: IsoDate;
  source: string;
  amountMinor: number;
  currency: CurrencyCode;
  clientId: number | null;
  notes: string;
}

export const LOAN_DIRECTIONS = ['lent', 'borrowed'] as const;
export type LoanDirection = (typeof LOAN_DIRECTIONS)[number];

/** Money between the user and one person. Neither income nor a cost, so it never touches the tax figures. */
export interface Loan extends Row {
  direction: LoanDirection;
  person: string;
  amountMinor: number;
  currency: CurrencyCode;
  date: IsoDate;
  /** When it should be paid back, if that was agreed. */
  dueDate: IsoDate | null;
  notes: string;
}

/** Part or all of a loan paid back, in the loan's own currency. */
export interface LoanPayment extends Row {
  loanId: number;
  date: IsoDate;
  amountMinor: number;
}

/** Everything the totals are worked out from. */
export interface LogBook {
  trips: readonly Trip[];
  receipts: readonly Receipt[];
  vehicles: readonly Vehicle[];
  readings: readonly OdometerReading[];
}

export interface Settings {
  region: RegionCode;
  currency: CurrencyCode;
  distanceUnit: DistanceUnit;
  rateMode: RateMode;
  /** Currency per distance unit, used when `rateMode` is `custom`. */
  customRate: number;
  /** Marginal tax rate used only for the "estimated savings" figure. */
  taxRatePct: number;
}
