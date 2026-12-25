import { create } from 'zustand';

import { amountText, todayIso, type CurrencyCode, type IsoDate, type ParsedReceipt, type ReceiptCategory } from '@/domain';

/** A scanned receipt on its way to the form: the stored image plus whatever the scanner read. */
export interface ReceiptDraft {
  imageUri: string | null;
  ocrText: string | null;
  parsed: ParsedReceipt | null;
  /** False when the photo was attached without text recognition. */
  scanned: boolean;
}

export interface ReceiptFields {
  merchant: string;
  /** Total exactly as typed. */
  amount: string;
  date: IsoDate;
  currency: CurrencyCode;
  category: ReceiptCategory;
  notes: string;
}

interface ReceiptFlowState extends ReceiptFields {
  scan: ReceiptDraft | null;
  /** Set once the receipt has been written to the database, so its photo is kept. */
  saved: boolean;
  /** Starts a new receipt from a scan, or an empty one to type in. */
  begin: (scan: ReceiptDraft | null, currency: CurrencyCode) => void;
  patch: (values: Partial<ReceiptFields>) => void;
  markSaved: () => void;
}

/** The receipt being built across the pages of the "add a receipt" flow. */
export const useReceiptFlow = create<ReceiptFlowState>((set) => ({
  scan: null,
  saved: false,
  merchant: '',
  amount: '',
  date: todayIso(),
  currency: 'USD',
  category: 'other',
  notes: '',

  begin: (scan, currency) =>
    set({
      scan,
      saved: false,
      merchant: scan?.parsed?.merchant ?? '',
      amount: amountText(scan?.parsed?.totalMinor),
      date: scan?.parsed?.date ?? todayIso(),
      currency,
      category: scan?.parsed?.category ?? 'other',
      notes: '',
    }),
  patch: (values) => set(values),
  markSaved: () => set({ saved: true }),
}));
