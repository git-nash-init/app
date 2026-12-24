export type RegionCode = 'US' | 'GB' | 'CA' | 'OTHER';
export type CurrencyCode = 'USD' | 'GBP' | 'CAD' | 'EUR' | 'INR' | 'AUD';
export type DistanceUnit = 'mi' | 'km';
export type TripPurpose = 'business' | 'personal';
export type TripSource = 'manual' | 'gps';
export type RateMode = 'regional' | 'custom';

export const RECEIPT_CATEGORIES = ['fuel', 'meals', 'tools', 'supplies', 'software', 'other'] as const;
export type ReceiptCategory = (typeof RECEIPT_CATEGORIES)[number];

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
  imageUri: string | null;
  ocrText: string | null;
  /** True for batch-imported receipts whose OCR values nobody has confirmed yet. */
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ReceiptInput = Omit<Receipt, 'id' | 'uuid' | 'createdAt' | 'updatedAt'>;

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
