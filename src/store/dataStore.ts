import { create } from 'zustand';

import {
  deleteAllEntries,
  deleteEntry,
  giveUnownedTo,
  insertEntry,
  listEntries,
  makeDefaultVehicle,
  updateEntry,
} from '@/db/tables';
import { ENTRY_KINDS, type Entries, type EntryKind } from '@/db/columns';
import type { InputOf, Vehicle } from '@/domain';
import { deleteReceiptImage } from '@/services/images';

type Lists = { [K in EntryKind]: Entries[K][] };

type Sortable = { id: number; date?: string; name?: string };

/** Dated entries newest first, the rest by name; ties go to the newest, so a fresh entry lands on top of its day. */
function inOrder(a: Sortable, b: Sortable): number {
  if (a.date !== undefined && b.date !== undefined && a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.name !== undefined && b.name !== undefined) return a.name.localeCompare(b.name);
  return b.id - a.id;
}

interface DataState extends Lists {
  loaded: boolean;
  load: () => Promise<void>;
  add: <K extends EntryKind>(kind: K, input: InputOf<Entries[K]>) => Promise<Entries[K]>;
  edit: <K extends EntryKind>(kind: K, id: number, input: InputOf<Entries[K]>) => Promise<void>;
  remove: (kind: EntryKind, id: number) => Promise<void>;
  /** Adds or changes a vehicle, keeping exactly one default. */
  saveVehicle: (id: number | null, input: InputOf<Vehicle>) => Promise<void>;
  wipe: () => Promise<void>;
}

const EMPTY: Lists = { vehicles: [], readings: [], clients: [], places: [], savedTrips: [], trips: [], receipts: [], income: [], loans: [], loanPayments: [] };

/**
 * In-memory mirror of the database. A contractor's log is a few thousand rows at most,
 * so every screen reads from here synchronously and SQLite stays the source of truth:
 * each change is written first and mirrored only once the write has succeeded.
 */
export const useDataStore = create<DataState>((set, get) => {
  // The two places that pick a list by name, because TypeScript cannot follow that by itself.
  const rows = <K extends EntryKind>(kind: K) => get()[kind] as unknown as Entries[K][];
  const put = <K extends EntryKind>(kind: K, list: Entries[K][]) =>
    set({ [kind]: [...list].sort(inOrder as (a: Entries[K], b: Entries[K]) => number) } as unknown as Partial<DataState>);

  return {
    ...EMPTY,
    loaded: false,

    load: async () => {
      const lists = await Promise.all(ENTRY_KINDS.map((kind) => listEntries(kind)));
      const next = Object.fromEntries(ENTRY_KINDS.map((kind, index) => [kind, (lists[index] as Sortable[]).sort(inOrder)]));
      set({ ...(next as unknown as Lists), loaded: true });
    },

    add: async (kind, input) => {
      const entry = await insertEntry(kind, input);
      put(kind, [...rows(kind), entry]);
      return entry;
    },

    edit: async (kind, id, input) => {
      const current = rows(kind).find((entry) => entry.id === id);
      if (!current) throw new Error('This entry no longer exists');
      const updated = await updateEntry(kind, current, input);
      put(kind, rows(kind).map((entry) => (entry.id === id ? updated : entry)));
    },

    remove: async (kind, id) => {
      const photo = kind === 'receipts' ? get().receipts.find((receipt) => receipt.id === id)?.imageFile : null;
      await deleteEntry(kind, id);
      put(kind, rows(kind).filter((entry) => entry.id !== id));
      // The database clears what hung on a removed vehicle, client or loan itself, so read it back.
      if (kind === 'vehicles' || kind === 'clients' || kind === 'loans') await get().load();
      // The row is gone; a leftover image only wastes space, so a failure here is not surfaced.
      if (photo) deleteReceiptImage(photo);
    },

    saveVehicle: async (id, input) => {
      const others = get().vehicles.filter((vehicle) => vehicle.id !== id);
      const first = others.length === 0;
      let vehicleId = id;
      if (id === null) vehicleId = (await get().add('vehicles', input)).id;
      else await get().edit('vehicles', id, input);
      if (first && id === null) await giveUnownedTo(vehicleId!);
      const active = others.filter((vehicle) => !vehicle.retired);
      if (!input.retired && (input.isDefault || !active.some((vehicle) => vehicle.isDefault))) await makeDefaultVehicle(vehicleId!);
      else if (input.retired && active.length > 0 && !active.some((vehicle) => vehicle.isDefault)) await makeDefaultVehicle(active[0].id);
      await get().load();
    },

    wipe: async () => {
      const photos = get().receipts.map((receipt) => receipt.imageFile);
      await deleteAllEntries();
      set(EMPTY);
      for (const photo of photos) if (photo) deleteReceiptImage(photo);
    },
  };
});
