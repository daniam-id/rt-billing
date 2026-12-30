import { create } from 'zustand';

export interface MeterDraft {
  initial: string;
  final: string;
}

interface MeterDraftState {
  drafts: Record<string, MeterDraft>;
  set: (id: string, draft: MeterDraft) => void;
  remove: (id: string) => void;
  reset: () => void;
}

// Unsaved readings live here, not in the row, so filtering or closing a house never discards them.
export const useMeterDrafts = create<MeterDraftState>((set) => ({
  drafts: {},
  set: (id, draft) => set((state) => ({ drafts: { ...state.drafts, [id]: draft } })),
  remove: (id) =>
    set((state) => {
      const drafts = { ...state.drafts };
      delete drafts[id];
      return { drafts };
    }),
  reset: () => set({ drafts: {} }),
}));
