import { create } from 'zustand';

import { distanceText, todayIso, type DistanceUnit, type IsoDate, type TripPurpose, type TripSource } from '@/domain';

export interface TripDraft {
  purpose: TripPurpose;
  date: IsoDate;
  startLabel: string;
  endLabel: string;
  /** Distance exactly as typed, in the user's unit. */
  distance: string;
  notes: string;
  source: TripSource;
  durationS: number | null;
}

interface TripDraftState extends TripDraft {
  /** Starts a new trip, optionally from a GPS measurement. */
  begin: (unit: DistanceUnit, measured?: { distanceM: number; durationS: number }) => void;
  patch: (values: Partial<TripDraft>) => void;
}

function blank(): TripDraft {
  return { purpose: 'business', date: todayIso(), startLabel: '', endLabel: '', distance: '', notes: '', source: 'manual', durationS: null };
}

/** The trip being built across the pages of the "log a trip" flow. */
export const useTripDraft = create<TripDraftState>((set) => ({
  ...blank(),
  begin: (unit, measured) =>
    set(
      measured
        ? { ...blank(), distance: distanceText(measured.distanceM, unit), source: 'gps', durationS: measured.durationS }
        : blank()
    ),
  patch: (values) => set(values),
}));
