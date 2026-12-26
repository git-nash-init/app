import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { newUuid } from '@/db/client';

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

/** Longest edge after compression. Enough for ML Kit and for reading the receipt later. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.7;
/** Lists show receipts 44dp wide; this stays sharp on the densest screens. */
const THUMB_EDGE = 176;
export const MAX_BATCH = 10;

export type PickResult = { status: 'picked'; images: PickedImage[] } | { status: 'cancelled' } | { status: 'denied' };

export async function captureReceipt(): Promise<PickResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (result.canceled) return { status: 'cancelled' };
  return { status: 'picked', images: result.assets.map(({ uri, width, height }) => ({ uri, width, height })) };
}

/** Uses the system photo picker, which needs no storage permission. */
export async function pickReceipts(multiple: boolean): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    exif: false,
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? MAX_BATCH : 1,
  });
  if (result.canceled) return { status: 'cancelled' };
  return {
    status: 'picked',
    images: result.assets.slice(0, MAX_BATCH).map(({ uri, width, height }) => ({ uri, width, height })),
  };
}

function receiptsDirectory(): Directory {
  const directory = new Directory(Paths.document, 'receipts');
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/**
 * Downscales and re-encodes a picked image, then stores it in the app's private
 * documents directory. Returns the stored file's URI. The original is left untouched.
 */
export async function storeReceiptImage(image: PickedImage): Promise<string> {
  const context = ImageManipulator.manipulate(image.uri);
  try {
    const longest = Math.max(image.width, image.height);
    if (longest > MAX_EDGE) {
      context.resize(image.width >= image.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
    }
    const rendered = await context.renderAsync();
    try {
      const saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
      const destination = new File(receiptsDirectory(), `${newUuid()}.jpg`);
      await new File(saved.uri).move(destination);
      await storeThumbnail(image, destination).catch(() => undefined);
      return destination.uri;
    } finally {
      rendered.release();
    }
  } finally {
    context.release();
  }
}

function thumbnailFor(uri: string): File {
  return new File(uri.replace(/\.jpg$/, '_thumb.jpg'));
}

async function storeThumbnail(image: PickedImage, original: File): Promise<void> {
  const context = ImageManipulator.manipulate(original.uri);
  try {
    // Sized by the short edge, because lists crop to a square.
    context.resize(image.width >= image.height ? { height: THUMB_EDGE } : { width: THUMB_EDGE });
    const rendered = await context.renderAsync();
    try {
      const saved = await rendered.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
      await new File(saved.uri).move(thumbnailFor(original.uri));
    } finally {
      rendered.release();
    }
  } finally {
    context.release();
  }
}

const thumbnails = new Map<string, string>();

/** The small copy used in lists, or the photo itself for receipts saved before small copies existed. */
export function receiptThumbnail(uri: string): string {
  const known = thumbnails.get(uri);
  if (known) return known;
  let result = uri;
  try {
    const file = thumbnailFor(uri);
    if (file.exists) result = file.uri;
  } catch {
    // Not a stored file (browser preview): show the image as it is.
  }
  thumbnails.set(uri, result);
  return result;
}

/** Best effort: a missing file is not an error. Only ever deletes inside the receipts directory. */
export function deleteReceiptImage(uri: string): void {
  try {
    const file = new File(uri);
    if (file.parentDirectory.uri.replace(/\/$/, '') !== receiptsDirectory().uri.replace(/\/$/, '')) return;
    if (file.exists) file.delete();
    const thumbnail = thumbnailFor(uri);
    if (thumbnail.exists) thumbnail.delete();
    thumbnails.delete(uri);
  } catch {
    // Nothing useful to do; the database row is already gone.
  }
}
