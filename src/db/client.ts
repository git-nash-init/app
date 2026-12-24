import * as SQLite from 'expo-sqlite';

import { MIGRATIONS } from './schema';

const DATABASE_NAME = 'milesnap.db';

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  // WAL keeps reads fast while a write is in flight; foreign_keys is off by default in SQLite.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      // PRAGMA does not accept bound parameters; `next` is a loop counter, never user input.
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}

/** The single shared connection. Opens and migrates on first use. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!opening) {
    opening = open().catch((error) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** RFC 4122 v4-shaped id. Uniqueness, not secrecy, is what matters here. */
export function newUuid(): string {
  const random = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
  if (random) return random();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    return (char === 'x' ? value : (value & 0x3) | 0x8).toString(16);
  });
}
