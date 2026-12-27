import { isValidIsoDate } from '@/domain/dates';
import { CURRENCIES, LOAN_DIRECTIONS, RECEIPT_CATEGORIES, VEHICLE_KINDS, type Settings } from '@/domain/types';

import { ENTRY_KINDS, TABLES, type ColumnType, type Entries, type EntryKind } from './columns';

/**
 * The backup file is a zip: this JSON document, then every receipt photo under photos/.
 * Entries refer to each other by uuid, because row numbers differ between phones.
 */
export const BACKUP_JSON = 'milesnap.json';
export const PHOTO_FOLDER = 'photos/';
/** 2: money lent and borrowed. An app that does not know it must refuse the file, not drop entries quietly. */
const FORMAT = 2;

type Lists = { [K in EntryKind]: readonly Entries[K][] };
type Fields = Record<string, unknown>;

/** Fields that point at another entry. */
const LINKED = ['vehicles', 'clients', 'loans'] as const;
type Linked = (typeof LINKED)[number];
const LINKS: Record<string, Linked> = { vehicleId: 'vehicles', clientId: 'clients', loanId: 'loans' };
/** Entries that mean nothing without the one they belong to. */
const PART_OF: Partial<Record<EntryKind, string>> = { readings: 'vehicleId', loanPayments: 'loanId' };

export interface BackupContents {
  createdAt: string;
  settings: Partial<Settings> | null;
  /** Links hold the uuid of the other entry, or null. */
  entries: { [K in EntryKind]: Fields[] };
  /** Entries that were damaged and left out. */
  rejected: number;
}

export function encodeBackup(lists: Lists, settings: Settings, createdAt: string): string {
  const uuidOf = Object.fromEntries(LINKED.map((kind) => [kind, new Map(lists[kind].map((entry) => [entry.id, entry.uuid]))])) as Record<Linked, Map<number, string>>;
  const entries = Object.fromEntries(
    ENTRY_KINDS.map((kind) => [
      kind,
      (lists[kind] as readonly object[]).map((entry) => {
        const { id: _id, ...fields } = entry as Fields;
        for (const [field, target] of Object.entries(LINKS)) {
          if (field in fields) fields[field] = uuidOf[target].get(fields[field] as number) ?? null;
        }
        return fields;
      }),
    ])
  );
  return JSON.stringify({ app: 'milesnap', format: FORMAT, createdAt, settings, entries });
}

export class BackupError extends Error {}

const ALLOWED: Record<string, readonly string[]> = {
  purpose: ['business', 'personal'],
  source_trips: ['manual', 'gps'],
  category: RECEIPT_CATEGORIES,
  currency: CURRENCIES,
  kind: VEHICLE_KINDS,
  direction: LOAN_DIRECTIONS,
};
const MAX_TEXT = 20_000;
const PHOTO_NAME = /^[A-Za-z0-9_-]+\.jpg$/;

function acceptable(kind: EntryKind, field: string, value: unknown, type: ColumnType): boolean {
  if (value === null || value === undefined) return type.endsWith('?');
  if (type === 'bool') return typeof value === 'boolean';
  if (type.startsWith('int')) return Number.isSafeInteger(value) && (value as number) >= 0;
  if (type.startsWith('real')) return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (typeof value !== 'string' || value.length > MAX_TEXT) return false;
  if (field === 'date' || field === 'dueDate') return isValidIsoDate(value);
  if (field === 'imageFile') return PHOTO_NAME.test(value);
  const allowed = ALLOWED[field === 'source' ? `source_${kind}` : field];
  return !allowed || allowed.includes(value);
}

/** Reads a backup, keeping only what is well formed. Anyone can hand over a file, so nothing in it is trusted. */
export function decodeBackup(text: string): BackupContents {
  let document: Fields;
  try {
    document = JSON.parse(text) as Fields;
  } catch {
    throw new BackupError('This file is damaged and cannot be read.');
  }
  if (typeof document !== 'object' || document === null || document.app !== 'milesnap' || typeof document.entries !== 'object' || document.entries === null) {
    throw new BackupError('This is not a MileSnap backup.');
  }
  if (typeof document.format !== 'number' || document.format > FORMAT) {
    throw new BackupError('This backup was made by a newer MileSnap. Update the app, then try again.');
  }

  let rejected = 0;
  const entries = {} as BackupContents['entries'];
  for (const kind of ENTRY_KINDS) {
    const source = (document.entries as Fields)[kind];
    entries[kind] = (Array.isArray(source) ? source : []).flatMap((item: unknown) => {
      const from = (typeof item === 'object' && item !== null ? item : {}) as Fields;
      const identified = [from.uuid, from.createdAt, from.updatedAt].every((value) => typeof value === 'string' && value.length > 0 && value.length < 80);
      const clean: Fields = { uuid: from.uuid, createdAt: from.createdAt, updatedAt: from.updatedAt };
      const valid = Object.entries(TABLES[kind].columns as Record<string, readonly [string, ColumnType]>).every(([field, [, type]]) => {
        const value = from[field] ?? null;
        clean[field] = value;
        // A link that leads nowhere is dropped later; it does not spoil the entry.
        if (field in LINKS) return value === null || typeof value === 'string';
        return acceptable(kind, field, value, type);
      });
      if (identified && valid) return [clean];
      rejected++;
      return [];
    });
  }
  return {
    createdAt: typeof document.createdAt === 'string' ? document.createdAt : '',
    settings: typeof document.settings === 'object' ? (document.settings as Partial<Settings> | null) : null,
    entries,
    rejected,
  };
}

/** Writes one entry and returns its new row number. */
export type Insert = (kind: EntryKind, fields: Fields, identity: { uuid: string; createdAt: string; updatedAt: string }) => Promise<number>;

export interface RestoreResult {
  added: number;
  alreadyThere: number;
}

/** Adds what is missing. An entry that is already on this phone is left exactly as it is. */
export async function mergeBackup(backup: BackupContents, existing: Lists, insert: Insert): Promise<RestoreResult> {
  const result: RestoreResult = { added: 0, alreadyThere: 0 };
  const idOf = Object.fromEntries(LINKED.map((kind) => [kind, new Map(existing[kind].map((entry) => [entry.uuid, entry.id]))])) as Record<Linked, Map<string, number>>;
  let hasDefault = existing.vehicles.some((vehicle) => vehicle.isDefault);

  for (const kind of ENTRY_KINDS) {
    const known = new Set((existing[kind] as readonly { uuid: string }[]).map((entry) => entry.uuid));
    for (const entry of backup.entries[kind]) {
      const { uuid, createdAt, updatedAt, ...fields } = entry as Fields & { uuid: string; createdAt: string; updatedAt: string };
      if (known.has(uuid)) {
        result.alreadyThere++;
        continue;
      }
      for (const [field, target] of Object.entries(LINKS)) {
        if (field in fields) fields[field] = idOf[target].get(fields[field] as string) ?? null;
      }
      const owner = PART_OF[kind];
      if (owner && fields[owner] === null) continue;
      if (kind === 'vehicles') {
        fields.isDefault = fields.isDefault === true && !hasDefault;
        hasDefault ||= fields.isDefault === true;
      }
      const id = await insert(kind, fields, { uuid, createdAt, updatedAt });
      if (kind in idOf) idOf[kind as Linked].set(uuid, id);
      known.add(uuid);
      result.added++;
    }
  }
  return result;
}
