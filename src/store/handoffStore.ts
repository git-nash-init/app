import { create } from 'zustand';

import type { ParsedReceipt } from '@/domain';

export interface MeasuredTrip {
  distanceM: number;
  durationS: number;
}

/** A photographed receipt on its way to the form: the stored image plus whatever the scanner read. */
export interface ReceiptScan {
  imageFile: string;
  ocrText: string | null;
  parsed: ParsedReceipt | null;
  /** False when the photo was attached without text recognition. */
  scanned: boolean;
}

interface HandoffState {
  trip: MeasuredTrip | null;
  scan: ReceiptScan | null;
  set: (values: { trip?: MeasuredTrip | null; scan?: ReceiptScan | null }) => void;
}

/** What the tracker or the camera hands to the entry form that opens next. */
export const useHandoff = create<HandoffState>((set) => ({
  trip: null,
  scan: null,
  set: (values) => set(values),
}));
