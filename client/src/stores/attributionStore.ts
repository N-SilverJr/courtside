import type { Attribution } from '@courtside/shared';
import { create } from 'zustand';

/**
 * Tracks which provider attributions are required by data currently on
 * screen (reference-counted by mounted queries). The footer renders them, so
 * e.g. the SportScore link appears on every page that shows SportScore data.
 */
interface AttributionState {
  counts: Record<string, { attribution: Attribution; count: number }>;
  add: (list: Attribution[]) => void;
  release: (list: Attribution[]) => void;
}

export const useAttributionStore = create<AttributionState>()((set) => ({
  counts: {},
  add: (list) =>
    set((s) => {
      const counts = { ...s.counts };
      for (const a of list) counts[a.provider] = { attribution: a, count: (counts[a.provider]?.count ?? 0) + 1 };
      return { counts };
    }),
  release: (list) =>
    set((s) => {
      const counts = { ...s.counts };
      for (const a of list) {
        const c = counts[a.provider];
        if (!c) continue;
        if (c.count <= 1) delete counts[a.provider];
        else counts[a.provider] = { ...c, count: c.count - 1 };
      }
      return { counts };
    }),
}));
