import { create } from 'zustand';

export interface MeterDraft {
  initial: string;
  final: string;
  // The stored reading when typing began. Refreshing it later would hide someone else's save.
  seen?: { initialMeter: number | null; finalMeter: number | null };
}

interface MeterDraftState {
  drafts: Record<string, MeterDraft>;
  set: (id: string, draft: MeterDraft) => void;
  forgetSeen: (id: string) => void;
  remove: (id: string) => void;
  reset: () => void;
}

// Unsaved readings live here, not in the row, so filtering or closing a house never discards them.
export const useMeterDrafts = create<MeterDraftState>((set) => ({
  drafts: {},
  set: (id, draft) => set((state) => ({ drafts: { ...state.drafts, [id]: draft } })),
  forgetSeen: (id) =>
    set((state) => (state.drafts[id] ? { drafts: { ...state.drafts, [id]: { ...state.drafts[id], seen: undefined } } } : state)),
  remove: (id) =>
    set((state) => {
      const drafts = { ...state.drafts };
      delete drafts[id];
      return { drafts };
    }),
  reset: () => set({ drafts: {} }),
}));

export function draftFor(record: { initialMeter: number | null; finalMeter: number | null }, draft?: MeterDraft): Required<MeterDraft> {
  const text = (value: number | null) => value?.toString() ?? '';
  const seen = draft?.seen ?? { initialMeter: record.initialMeter, finalMeter: record.finalMeter };
  // A field the officer never touched follows the server, for example when last month's reading fills the opening meter.
  const initialTouched = draft !== undefined && draft.initial !== text(seen.initialMeter);
  const finalTouched = draft !== undefined && draft.final !== text(seen.finalMeter);
  return {
    initial: initialTouched ? draft.initial : text(record.initialMeter),
    final: finalTouched ? draft.final : text(record.finalMeter),
    seen: {
      initialMeter: initialTouched ? seen.initialMeter : record.initialMeter,
      finalMeter: finalTouched ? seen.finalMeter : record.finalMeter,
    },
  };
}
