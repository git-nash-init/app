import type { Client, Income, InputOf, OdometerReading, Place, Receipt, SavedTrip, Trip, Vehicle } from '@/domain/types';

import { getDb, newUuid, nowIso } from './client';

/** Every kind of entry the user can make, by the name of its table. */
export interface Entries {
  vehicles: Vehicle;
  readings: OdometerReading;
  clients: Client;
  places: Place;
  savedTrips: SavedTrip;
  trips: Trip;
  receipts: Receipt;
  income: Income;
}
export type EntryKind = keyof Entries;

/** Adding "?" allows null. */
export type ColumnType = 'text' | 'int' | 'real' | 'bool' | 'text?' | 'int?' | 'real?';
type SqlValue = string | number | null;

export interface TableSpec {
  table: string;
  /** Field name in the app to [column, type]. */
  columns: Record<string, readonly [column: string, type: ColumnType]>;
}

type Columns<T extends { id: number; uuid: string; createdAt: string; updatedAt: string }> = {
  table: string;
  columns: { [K in keyof InputOf<T>]-?: readonly [string, ColumnType] };
};

/** Listed so that a table comes after the ones it refers to. */
export const TABLES: { [K in EntryKind]: Columns<Entries[K]> } = {
  vehicles: {
    table: 'vehicles',
    columns: {
      name: ['name', 'text'],
      kind: ['kind', 'text'],
      ownRate: ['own_rate', 'real?'],
      isDefault: ['is_default', 'bool'],
      retired: ['retired', 'bool'],
    },
  },
  readings: {
    table: 'odometer_readings',
    columns: { vehicleId: ['vehicle_id', 'int'], date: ['date', 'text'], readingM: ['reading_m', 'int'] },
  },
  clients: {
    table: 'clients',
    columns: { name: ['name', 'text'], rate: ['rate', 'real?'], retired: ['retired', 'bool'] },
  },
  places: { table: 'places', columns: { name: ['name', 'text'] } },
  savedTrips: {
    table: 'saved_trips',
    columns: {
      startLabel: ['start_label', 'text'],
      endLabel: ['end_label', 'text'],
      purpose: ['purpose', 'text'],
      distanceM: ['distance_m', 'int'],
      vehicleId: ['vehicle_id', 'int?'],
      clientId: ['client_id', 'int?'],
      notes: ['notes', 'text'],
    },
  },
  trips: {
    table: 'trips',
    columns: {
      date: ['date', 'text'],
      startLabel: ['start_label', 'text'],
      endLabel: ['end_label', 'text'],
      purpose: ['purpose', 'text'],
      distanceM: ['distance_m', 'int'],
      durationS: ['duration_s', 'int?'],
      source: ['source', 'text'],
      notes: ['notes', 'text'],
      vehicleId: ['vehicle_id', 'int?'],
      clientId: ['client_id', 'int?'],
    },
  },
  receipts: {
    table: 'receipts',
    columns: {
      date: ['date', 'text'],
      merchant: ['merchant', 'text'],
      amountMinor: ['amount_minor', 'int'],
      currency: ['currency', 'text'],
      category: ['category', 'text'],
      notes: ['notes', 'text'],
      imageFile: ['image_uri', 'text?'],
      ocrText: ['ocr_text', 'text?'],
      needsReview: ['needs_review', 'bool'],
      vehicleId: ['vehicle_id', 'int?'],
      clientId: ['client_id', 'int?'],
      gstNumber: ['gst_number', 'text?'],
      gstMinor: ['gst_minor', 'int?'],
    },
  },
  income: {
    table: 'income',
    columns: {
      date: ['date', 'text'],
      source: ['source', 'text'],
      amountMinor: ['amount_minor', 'int'],
      currency: ['currency', 'text'],
      clientId: ['client_id', 'int?'],
      notes: ['notes', 'text'],
    },
  },
};

export const ENTRY_KINDS = Object.keys(TABLES) as EntryKind[];

const spec = (kind: EntryKind): TableSpec => TABLES[kind];

function toSql(value: unknown, type: ColumnType): SqlValue {
  if (value === null || value === undefined) return null;
  if (type === 'bool') return value ? 1 : 0;
  if (type.startsWith('int')) return Math.round(value as number);
  return value as SqlValue;
}

const values = (kind: EntryKind, input: object): SqlValue[] =>
  Object.entries(spec(kind).columns).map(([field, [, type]]) => toSql((input as Record<string, unknown>)[field], type));

function fromSql<K extends EntryKind>(kind: K, row: Record<string, SqlValue>): Entries[K] {
  const entry: Record<string, unknown> = { id: row.id, uuid: row.uuid, createdAt: row.created_at, updatedAt: row.updated_at };
  for (const [field, [column, type]] of Object.entries(spec(kind).columns)) {
    entry[field] = type === 'bool' ? row[column] === 1 : (row[column] ?? null);
  }
  return entry as unknown as Entries[K];
}

export async function listEntries<K extends EntryKind>(kind: K): Promise<Entries[K][]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Record<string, SqlValue>>(`SELECT * FROM ${spec(kind).table}`);
  return rows.map((row) => fromSql(kind, row));
}

/** Saves a new entry. A restored one brings its own identity and times. */
export async function insertEntry<K extends EntryKind>(
  kind: K,
  input: InputOf<Entries[K]>,
  identity: { uuid: string; createdAt: string; updatedAt: string } = { uuid: newUuid(), createdAt: nowIso(), updatedAt: nowIso() }
): Promise<Entries[K]> {
  const db = await getDb();
  const { table, columns } = spec(kind);
  const names = Object.values(columns).map(([column]) => column);
  const data = values(kind, input);
  const result = await db.runAsync(
    `INSERT INTO ${table} (uuid, created_at, updated_at, ${names.join(', ')}) VALUES (${['?', '?', '?', ...names.map(() => '?')].join(', ')})`,
    [identity.uuid, identity.createdAt, identity.updatedAt, ...data]
  );
  const row: Record<string, SqlValue> = {
    id: result.lastInsertRowId,
    uuid: identity.uuid,
    created_at: identity.createdAt,
    updated_at: identity.updatedAt,
  };
  names.forEach((name, index) => (row[name] = data[index]));
  return fromSql(kind, row);
}

export async function updateEntry<K extends EntryKind>(kind: K, current: Entries[K], input: InputOf<Entries[K]>): Promise<Entries[K]> {
  const db = await getDb();
  const { table, columns } = spec(kind);
  const names = Object.values(columns).map(([column]) => column);
  const data = values(kind, input);
  const updatedAt = nowIso();
  await db.runAsync(`UPDATE ${table} SET ${names.map((name) => `${name} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, [...data, updatedAt, current.id]);
  const row: Record<string, SqlValue> = { id: current.id, uuid: current.uuid, created_at: current.createdAt, updated_at: updatedAt };
  names.forEach((name, index) => (row[name] = data[index]));
  return fromSql(kind, row);
}

export async function deleteEntry(kind: EntryKind, id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM ${spec(kind).table} WHERE id = ?`, [id]);
}

/** Removes every entry. Settings and unlocked exports stay. */
export async function deleteAllEntries(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const kind of [...ENTRY_KINDS].reverse()) await db.execAsync(`DELETE FROM ${spec(kind).table}`);
  });
}

/** The first vehicle takes over everything logged before there were any. */
export async function giveUnownedTo(vehicleId: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE trips SET vehicle_id = ? WHERE vehicle_id IS NULL', [vehicleId]);
  await db.runAsync("UPDATE receipts SET vehicle_id = ? WHERE vehicle_id IS NULL AND category IN ('fuel', 'upkeep')", [vehicleId]);
}

export async function makeDefaultVehicle(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE vehicles SET is_default = (id = ?)', [id]);
}
