import type { InputOf } from '@/domain/types';

import { getDb, newUuid, nowIso } from './client';
import { ENTRY_KINDS, TABLES, type ColumnType, type Entries, type EntryKind, type TableSpec } from './columns';

type SqlValue = string | number | null;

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
/** Runs several changes as one: all of them happen, or none. */
export async function inTransaction(work: () => Promise<void>): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(work);
}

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
