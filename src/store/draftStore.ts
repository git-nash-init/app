import { create } from 'zustand';

import type { ParsedReceipt } from '@/domain';

/** A scanned receipt on its way to the form: the stored image plus whatever the scanner read. */
export interface ReceiptDraft {
  imageUri: string | null;
  ocrText: string | null;
  parsed: ParsedReceipt | null;
  /** False when the photo was attached without text recognition. */
  scanned: boolean;
}

interface DraftState {
  draft: ReceiptDraft | null;
  set: (draft: ReceiptDraft) => void;
  /** Returns the draft and clears it, so it is used by exactly one form. */
  take: () => ReceiptDraft | null;
}

/** Hands a scan result from the Receipts tab to the new-receipt screen without serialising it into the URL. */
export const useReceiptDraft = create<DraftState>((set, get) => ({
  draft: null,
  set: (draft) => set({ draft }),
  take: () => {
    const { draft } = get();
    if (draft) set({ draft: null });
    return draft;
  },
}));
