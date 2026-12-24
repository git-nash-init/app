import { create } from 'zustand';

import { wipeAllData } from '@/db/kvRepo';
import * as receiptsRepo from '@/db/receiptsRepo';
import * as tripsRepo from '@/db/tripsRepo';
import type { Receipt, ReceiptInput, Trip, TripInput } from '@/domain';
import { deleteReceiptImage } from '@/services/images';

/** Newest first; ties broken by insertion order so a fresh entry lands on top of its day. */
function byDateDesc<T extends { date: string; id: number }>(a: T, b: T): number {
  return a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1;
}

interface DataState {
  trips: Trip[];
  receipts: Receipt[];
  loaded: boolean;
  load: () => Promise<void>;
  addTrip: (input: TripInput) => Promise<Trip>;
  editTrip: (id: number, input: TripInput) => Promise<void>;
  removeTrip: (id: number) => Promise<void>;
  addReceipt: (input: ReceiptInput) => Promise<Receipt>;
  editReceipt: (id: number, input: ReceiptInput) => Promise<void>;
  removeReceipt: (id: number) => Promise<void>;
  wipe: () => Promise<void>;
}

/**
 * In-memory mirror of the database. A contractor's log is a few thousand rows at most,
 * so every screen reads from here synchronously and SQLite stays the source of truth:
 * each mutation is written first and mirrored only once the write has succeeded.
 */
export const useDataStore = create<DataState>((set, get) => ({
  trips: [],
  receipts: [],
  loaded: false,

  load: async () => {
    const [trips, receipts] = await Promise.all([tripsRepo.listTrips(), receiptsRepo.listReceipts()]);
    set({ trips, receipts, loaded: true });
  },

  addTrip: async (input) => {
    const trip = await tripsRepo.insertTrip(input);
    set({ trips: [...get().trips, trip].sort(byDateDesc) });
    return trip;
  },

  editTrip: async (id, input) => {
    await tripsRepo.updateTrip(id, input);
    set({
      trips: get()
        .trips.map((trip) => (trip.id === id ? { ...trip, ...input, distanceM: Math.round(input.distanceM) } : trip))
        .sort(byDateDesc),
    });
  },

  removeTrip: async (id) => {
    await tripsRepo.deleteTrip(id);
    set({ trips: get().trips.filter((trip) => trip.id !== id) });
  },

  addReceipt: async (input) => {
    const receipt = await receiptsRepo.insertReceipt(input);
    set({ receipts: [...get().receipts, receipt].sort(byDateDesc) });
    return receipt;
  },

  editReceipt: async (id, input) => {
    await receiptsRepo.updateReceipt(id, input);
    set({
      receipts: get()
        .receipts.map((receipt) =>
          receipt.id === id ? { ...receipt, ...input, amountMinor: Math.round(input.amountMinor) } : receipt
        )
        .sort(byDateDesc),
    });
  },

  removeReceipt: async (id) => {
    const existing = get().receipts.find((receipt) => receipt.id === id);
    await receiptsRepo.deleteReceipt(id);
    set({ receipts: get().receipts.filter((receipt) => receipt.id !== id) });
    // The row is gone; a leftover image only wastes space, so a failure here is not surfaced.
    if (existing?.imageUri) deleteReceiptImage(existing.imageUri);
  },

  wipe: async () => {
    const images = get().receipts.map((receipt) => receipt.imageUri);
    await wipeAllData();
    set({ trips: [], receipts: [] });
    for (const uri of images) if (uri) deleteReceiptImage(uri);
  },
}));
