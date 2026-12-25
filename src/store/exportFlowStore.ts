import { create } from 'zustand';

import type { PeriodKind } from '@/domain';
import type { ExportFormat } from '@/services/exporter';

interface ExportFlowState {
  kind: PeriodKind;
  /** How many months or tax years back from the current one. */
  offset: number;
  /** The format of the report that was just shared, for the confirmation page. */
  lastFormat: ExportFormat | null;
  begin: () => void;
  setKind: (kind: PeriodKind) => void;
  step: (by: number) => void;
  setLastFormat: (format: ExportFormat) => void;
}

/** The period chosen on the first page of the export flow, read by the pages after it. */
export const useExportFlow = create<ExportFlowState>((set) => ({
  kind: 'month',
  offset: 0,
  lastFormat: null,
  begin: () => set({ kind: 'month', offset: 0, lastFormat: null }),
  setKind: (kind) => set({ kind, offset: 0 }),
  step: (by) => set((state) => ({ offset: Math.max(0, state.offset + by) })),
  setLastFormat: (lastFormat) => set({ lastFormat }),
}));
