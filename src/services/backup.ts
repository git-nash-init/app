import * as DocumentPicker from 'expo-document-picker';
import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { strFromU8, strToU8 } from 'fflate';
import { Platform } from 'react-native';

import { BACKUP_JSON, BackupError, decodeBackup, encodeBackup, mergeBackup, PHOTO_FOLDER, type RestoreResult } from '@/db/backup';
import { inTransaction, insertEntry } from '@/db/tables';
import { todayIso } from '@/domain';
import { useDataStore } from '@/store/dataStore';
import { useSettingsStore } from '@/store/settingsStore';

import { deleteReceiptImage, receiptPhotoFile, restoreReceiptPhoto } from './images';
import { createZip, openZip, ZipError, type ByteSource } from './zip';

export type Progress = (done: number, total: number) => void;

/** Lets the page redraw between photos. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Packs every entry and photo into one file and opens the share sheet, so the user decides
 * where it goes. Written piece by piece: a year of photos never sits in memory together.
 */
export async function shareBackup(onProgress: Progress): Promise<void> {
  const data = useDataStore.getState();
  const name = `milesnap-backup-${todayIso()}.zip`;
  const json = strToU8(encodeBackup(data, useSettingsStore.getState().settings, new Date().toISOString()));

  if (Platform.OS === 'web') {
    downloadOnWeb(json, name);
    return;
  }

  const target = new File(Paths.cache, name);
  if (target.exists) target.delete();
  target.create();
  const handle = target.open(FileMode.WriteOnly);
  try {
    const zip = createZip((chunk) => handle.writeBytesSync(chunk));
    zip.add(BACKUP_JSON, json, true);
    const photos = data.receipts.flatMap((receipt) => (receipt.imageFile ? [receipt.imageFile] : []));
    for (let index = 0; index < photos.length; index++) {
      onProgress(index, photos.length);
      const photo = receiptPhotoFile(photos[index]);
      if (photo) zip.add(PHOTO_FOLDER + photos[index], await photo.bytes(), false);
      await breathe();
    }
    zip.finish();
  } finally {
    handle.close();
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(target.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: 'Save your MileSnap backup' });
}

export type RestoreOutcome = { status: 'cancelled' } | ({ status: 'restored'; photosMissing: number; rejected: number } & RestoreResult);

/** Adds the entries of a chosen backup that this phone does not have. Throws BackupError with a message to show. */
export async function restoreBackup(onProgress: Progress): Promise<RestoreOutcome> {
  // Any type: some file apps label a zip as plain data and would grey it out.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled) return { status: 'cancelled' };
  const asset = picked.assets[0];

  let copy: File | null = null;
  let source: ByteSource;
  let close = () => {};
  if (Platform.OS === 'web') {
    const bytes = new Uint8Array(await asset.file!.arrayBuffer());
    source = { size: bytes.length, read: async (offset, length) => bytes.slice(offset, offset + length) };
  } else {
    copy = new File(asset.uri);
    const handle = copy.open(FileMode.ReadOnly);
    close = () => handle.close();
    source = {
      size: handle.size ?? 0,
      read: async (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    };
  }

  const addedPhotos: string[] = [];
  try {
    const files = new Map((await openZip(source)).map((entry) => [entry.name, entry]));
    const document = files.get(BACKUP_JSON);
    if (!document) throw new BackupError('This is not a MileSnap backup.');
    const backup = decodeBackup(strFromU8(await document.read()));

    const existing = useDataStore.getState();
    const wasEmpty = existing.trips.length + existing.receipts.length + existing.income.length === 0;
    const known = new Set(existing.receipts.map((receipt) => receipt.uuid));
    const wanted = backup.entries.receipts.filter((receipt) => receipt.imageFile !== null && !known.has(receipt.uuid as string));
    let photosMissing = 0;
    for (let index = 0; index < wanted.length; index++) {
      onProgress(index, wanted.length);
      const name = wanted[index].imageFile as string;
      const file = files.get(PHOTO_FOLDER + name);
      const already = Platform.OS !== 'web' && receiptPhotoFile(name) !== null;
      // One damaged photo must not cost the rest of the log.
      const stored = already || (Platform.OS !== 'web' && file ? await file.read().then((bytes) => restoreReceiptPhoto(name, bytes), () => false) : false);
      if (stored && !already) addedPhotos.push(name);
      if (!stored) {
        wanted[index].imageFile = null;
        photosMissing++;
      }
      await breathe();
    }

    let result: RestoreResult = { added: 0, alreadyThere: 0 };
    await inTransaction(async () => {
      result = await mergeBackup(backup, existing, async (kind, fields, identity) => (await insertEntry(kind, fields as never, identity)).id);
    });
    addedPhotos.length = 0;
    // On a new phone the backup also brings the region and rate; a phone in use keeps its own.
    if (wasEmpty && result.added > 0 && backup.settings) await useSettingsStore.getState().restore(backup.settings);
    await useDataStore.getState().load();
    return { status: 'restored', photosMissing, rejected: backup.rejected, ...result };
  } catch (error) {
    // Nothing was added, so photos copied over on the way would never be shown.
    addedPhotos.forEach(deleteReceiptImage);
    if (error instanceof ZipError) throw new BackupError('This is not a MileSnap backup, or the file is incomplete.');
    throw error;
  } finally {
    close();
    try {
      if (copy?.exists) copy.delete();
    } catch {
      // Only a leftover in the cache, which the phone clears by itself.
    }
  }
}

/** Preview only: photos are not kept in the browser. */
function downloadOnWeb(json: Uint8Array, name: string): void {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  const zip = createZip((chunk) => chunks.push(new Uint8Array(chunk)));
  zip.add(BACKUP_JSON, json, true);
  zip.finish();
  const url = URL.createObjectURL(new Blob(chunks, { type: 'application/zip' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
