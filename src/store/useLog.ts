import { useMemo } from 'react';

import { worthOf, type LogBook, type Settings, type Worth } from '@/domain';

import { useDataStore } from './dataStore';
import { useSettingsStore } from './settingsStore';

/** The parts of the log that totals are made from. */
export function useLog(): LogBook {
  const trips = useDataStore((state) => state.trips);
  const receipts = useDataStore((state) => state.receipts);
  const vehicles = useDataStore((state) => state.vehicles);
  const readings = useDataStore((state) => state.readings);
  return useMemo(() => ({ trips, receipts, vehicles, readings }), [trips, receipts, vehicles, readings]);
}

let last: { parts: unknown[]; worth: Worth } | null = null;

/** Several pages stay mounted behind each other; they share one calculation until something changes. */
function sharedWorth(log: LogBook, settings: Settings): Worth {
  const parts = [log.trips, log.receipts, log.vehicles, log.readings, settings];
  if (!last || last.parts.some((part, index) => part !== parts[index])) last = { parts, worth: worthOf(log, settings) };
  return last.worth;
}

export function useWorth(log: LogBook): Worth {
  const settings = useSettingsStore((state) => state.settings);
  return useMemo(() => sharedWorth(log, settings), [log, settings]);
}
