import { inflateSync, strFromU8, Zip, ZipDeflate, ZipPassThrough } from 'fflate';

/** Zip files read and written piece by piece, so hundreds of photos never sit in memory together. */

export interface ByteSource {
  size: number;
  read: (offset: number, length: number) => Promise<Uint8Array>;
}

export interface ZipEntry {
  name: string;
  size: number;
  read: () => Promise<Uint8Array>;
}

export class ZipError extends Error {}

const END_RECORD = 0x06054b50;
const DIRECTORY_RECORD = 0x02014b50;
const LOCAL_RECORD = 0x04034b50;
/** Nothing MileSnap writes comes close; stops a small file that unpacks to gigabytes. */
export const MAX_ENTRY_BYTES = 60_000_000;
const MAX_DIRECTORY_BYTES = 20_000_000;

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** Lists a zip's contents from the directory at its end. */
export async function openZip(source: ByteSource): Promise<ZipEntry[]> {
  const tailSize = Math.min(source.size, 65_557);
  const tail = await source.read(source.size - tailSize, tailSize);
  const tailView = view(tail);
  let end = tail.length - 22;
  while (end >= 0 && tailView.getUint32(end, true) !== END_RECORD) end--;
  if (end < 0) throw new ZipError('Not a zip file');

  const count = tailView.getUint16(end + 10, true);
  const directorySize = tailView.getUint32(end + 12, true);
  const directoryStart = tailView.getUint32(end + 16, true);
  if (directorySize > MAX_DIRECTORY_BYTES || directoryStart + directorySize > source.size) throw new ZipError('Damaged zip file');
  const directory = await source.read(directoryStart, directorySize);
  const table = view(directory);

  const entries: ZipEntry[] = [];
  let at = 0;
  for (let index = 0; index < count; index++) {
    if (at + 46 > directory.length || table.getUint32(at, true) !== DIRECTORY_RECORD) throw new ZipError('Damaged zip file');
    const method = table.getUint16(at + 10, true);
    const packed = table.getUint32(at + 20, true);
    const size = table.getUint32(at + 24, true);
    const nameLength = table.getUint16(at + 28, true);
    const local = table.getUint32(at + 42, true);
    const name = strFromU8(directory.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + table.getUint16(at + 30, true) + table.getUint16(at + 32, true);

    entries.push({
      name,
      size,
      read: async () => {
        if (size > MAX_ENTRY_BYTES || packed > MAX_ENTRY_BYTES || (method !== 0 && method !== 8)) throw new ZipError('Unexpected file in the backup');
        const header = await source.read(local, 30);
        if (header.length < 30 || view(header).getUint32(0, true) !== LOCAL_RECORD) throw new ZipError('Damaged zip file');
        const start = local + 30 + view(header).getUint16(26, true) + view(header).getUint16(28, true);
        const data = await source.read(start, packed);
        if (data.length !== packed) throw new ZipError('Damaged zip file');
        // The given output size is also a limit, whatever the data claims.
        const bytes = method === 0 ? data : inflateSync(data, { out: new Uint8Array(size) });
        if (bytes.length !== size) throw new ZipError('Damaged zip file');
        return bytes;
      },
    });
  }
  return entries;
}

export interface ZipWriter {
  add: (name: string, bytes: Uint8Array, compress: boolean) => void;
  finish: () => void;
}

export function createZip(write: (chunk: Uint8Array) => void): ZipWriter {
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    write(chunk);
  });
  return {
    add: (name, bytes, compress) => {
      // Photos are compressed already; packing them again would only take time.
      const entry = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
      zip.add(entry);
      entry.push(bytes, true);
    },
    finish: () => zip.end(),
  };
}
