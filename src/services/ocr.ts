import { Platform } from 'react-native';

import type { OcrLine } from '@/domain/ocrParse';

export interface OcrOutput {
  lines: OcrLine[];
  text: string;
}

const EMPTY: OcrOutput = { lines: [], text: '' };

/**
 * On-device text recognition (ML Kit, bundled Latin model): no network, no per-scan cost.
 * Never throws — an unreadable image simply yields no lines and the user types the values.
 */
export async function recognizeReceipt(imageUri: string): Promise<OcrOutput> {
  if (Platform.OS !== 'android') return EMPTY;
  try {
    // Loaded lazily so the JS bundle still starts where the native module is absent (web preview, tests).
    const { recognizeText } = await import('rn-mlkit-ocr');
    const result = await recognizeText(imageUri, 'latin');
    const lines: OcrLine[] = result.blocks
      .flatMap((block) => block.lines)
      .map((line) => ({ text: line.text, y: line.frame.y, height: line.frame.height }))
      // Reading order: top to bottom. Blocks arrive grouped by layout, not by position.
      .sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
    return { lines, text: result.text };
  } catch {
    return EMPTY;
  }
}
