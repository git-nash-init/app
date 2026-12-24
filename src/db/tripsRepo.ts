import type { Trip, TripInput, TripPurpose, TripSource } from '@/domain/types';

import { getDb, newUuid, nowIso } from './client';

interface TripRow {
  id: number;
  uuid: string;
  date: string;
  start_label: string;
  end_label: string;
  purpose: string;
  distance_m: number;
  duration_s: number | null;
  source: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

function fromRow(row: TripRow): Trip {
  return {
    id: row.id,
    uuid: row.uuid,
    date: row.date,
    startLabel: row.start_label,
    endLabel: row.end_label,
    purpose: row.purpose as TripPurpose,
    distanceM: row.distance_m,
    durationS: row.duration_s,
    source: row.source as TripSource,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listTrips(): Promise<Trip[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TripRow>('SELECT * FROM trips ORDER BY date DESC, id DESC');
  return rows.map(fromRow);
}

export async function insertTrip(input: TripInput): Promise<Trip> {
  const db = await getDb();
  const now = nowIso();
  const uuid = newUuid();
  const result = await db.runAsync(
    `INSERT INTO trips (uuid, date, start_label, end_label, purpose, distance_m, duration_s, source, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uuid,
      input.date,
      input.startLabel,
      input.endLabel,
      input.purpose,
      Math.round(input.distanceM),
      input.durationS,
      input.source,
      input.notes,
      now,
      now,
    ]
  );
  return { ...input, distanceM: Math.round(input.distanceM), id: result.lastInsertRowId, uuid, createdAt: now, updatedAt: now };
}

export async function updateTrip(id: number, input: TripInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE trips SET date = ?, start_label = ?, end_label = ?, purpose = ?, distance_m = ?, duration_s = ?, source = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.date,
      input.startLabel,
      input.endLabel,
      input.purpose,
      Math.round(input.distanceM),
      input.durationS,
      input.source,
      input.notes,
      nowIso(),
      id,
    ]
  );
}

export async function deleteTrip(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM trips WHERE id = ?', [id]);
}
