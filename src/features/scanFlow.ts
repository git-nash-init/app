import { parseReceipt, todayIso, type ReceiptInput, type RegionCode, type Settings } from '@/domain';
import { defaultVehicleId, vehicleForReceipt } from '@/features/EntryTags';
import { receiptImageUri, storeReceiptImage, type PickedImage } from '@/services/images';
import { recognizeReceipt } from '@/services/ocr';
import { useDataStore } from '@/store/dataStore';
import type { ReceiptScan } from '@/store/handoffStore';

/** Compresses and stores the photo, then (optionally) reads it on-device. */
export async function prepareDraft(image: PickedImage, useOcr: boolean, region: RegionCode): Promise<ReceiptScan> {
  const imageFile = await storeReceiptImage(image);
  if (!useOcr) return { imageFile, ocrText: null, parsed: null, scanned: false };
  const { lines, text } = await recognizeReceipt(receiptImageUri(imageFile));
  return { imageFile, ocrText: text || null, parsed: parseReceipt(lines, region, todayIso()), scanned: true };
}

export function draftToInput(draft: ReceiptScan, settings: Settings): ReceiptInput {
  const category = draft.parsed?.category ?? 'other';
  return {
    date: draft.parsed?.date ?? todayIso(),
    merchant: draft.parsed?.merchant ?? '',
    amountMinor: draft.parsed?.totalMinor ?? 0,
    currency: settings.currency,
    category,
    notes: '',
    imageFile: draft.imageFile,
    ocrText: draft.ocrText,
    // Nobody has looked at these values yet; the list shows a "Review" badge until someone does.
    needsReview: true,
    vehicleId: vehicleForReceipt(category, defaultVehicleId(useDataStore.getState().vehicles)),
    clientId: null,
    gstNumber: draft.parsed?.gstNumber ?? null,
    gstMinor: draft.parsed?.gstMinor ?? null,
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
      await useDataStore.getState().add('receipts', draftToInput(draft, settings));
      result.saved++;
      if (useOcr) result.scanned++;
    } catch {
      result.failed++;
    }
  }
  return result;
}
