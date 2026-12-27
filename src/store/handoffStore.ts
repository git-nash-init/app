import { create } from 'zustand';

import type { ParsedReceipt, SavedTrip } from '@/domain';

export interface MeasuredTrip {
  distanceM: number;
  durationS: number;
}

/** What a repeated trip starts with; the date is always today. */
export type TripCopy = Pick<SavedTrip, 'startLabel' | 'endLabel' | 'purpose' | 'distanceM' | 'vehicleId' | 'clientId' | 'notes'>;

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
  copy: TripCopy | null;
  scan: ReceiptScan | null;
  set: (values: { trip?: MeasuredTrip | null; copy?: TripCopy | null; scan?: ReceiptScan | null }) => void;
}

/** What the tracker or the camera hands to the entry form that opens next. */
export const useHandoff = create<HandoffState>((set) => ({
  trip: null,
  copy: null,
  scan: null,
  set: (values) => set(values),
}));
