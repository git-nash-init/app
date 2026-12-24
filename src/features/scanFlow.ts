import { parseReceipt, todayIso, type ReceiptInput, type RegionCode, type Settings } from '@/domain';
import { storeReceiptImage, type PickedImage } from '@/services/images';
import { recognizeReceipt } from '@/services/ocr';
import { useDataStore } from '@/store/dataStore';
import type { ReceiptDraft } from '@/store/draftStore';

/** Compresses and stores the photo, then (optionally) reads it on-device. */
export async function prepareDraft(image: PickedImage, useOcr: boolean, region: RegionCode): Promise<ReceiptDraft> {
  const imageUri = await storeReceiptImage(image);
  if (!useOcr) return { imageUri, ocrText: null, parsed: null, scanned: false };
  const { lines, text } = await recognizeReceipt(imageUri);
  return { imageUri, ocrText: text || null, parsed: parseReceipt(lines, region, todayIso()), scanned: true };
}

export function draftToInput(draft: ReceiptDraft, settings: Settings): ReceiptInput {
  return {
    date: draft.parsed?.date ?? todayIso(),
    merchant: draft.parsed?.merchant ?? '',
    amountMinor: draft.parsed?.totalMinor ?? 0,
    currency: settings.currency,
    category: draft.parsed?.category ?? 'other',
    notes: '',
    imageUri: draft.imageUri,
    ocrText: draft.ocrText,
    // Nobody has looked at these values yet; the list shows a "Review" badge until someone does.
    needsReview: true,
  };
}

export interface BatchResult {
  saved: number;
  failed: number;
  scanned: number;
}

/**
 * Imports several photos in one go. The first `ocrCount` are read by the scanner; the
 * rest are attached unread. Every receipt is saved flagged for review.
 */
export async function importBatch(
  images: readonly PickedImage[],
  ocrCount: number,
  settings: Settings,
  onProgress: (done: number, total: number) => void
): Promise<BatchResult> {
  const result: BatchResult = { saved: 0, failed: 0, scanned: 0 };
  for (let index = 0; index < images.length; index++) {
    onProgress(index, images.length);
    try {
      const useOcr = index < ocrCount;
      const draft = await prepareDraft(images[index], useOcr, settings.region);
      await useDataStore.getState().addReceipt(draftToInput(draft, settings));
      result.saved++;
      if (useOcr) result.scanned++;
    } catch {
      result.failed++;
    }
  }
  return result;
}
