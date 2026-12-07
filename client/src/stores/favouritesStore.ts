import type { Favourite, FavouriteKind as Kind } from '@courtside/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/storage';

export type FavouriteKind = Kind;
export type FavouriteItem = Favourite;

export type FavouriteOp = { type: 'add'; item: FavouriteItem } | { type: 'remove'; kind: FavouriteKind; id: string };

/** Set by the account sync layer while signed in; guests stay local-only. */
let remote: ((op: FavouriteOp) => Promise<void>) | null = null;
export function setFavouritesRemote(fn: typeof remote): void {
  remote = fn;
}

interface FavouritesState {
  items: FavouriteItem[];
  /** Last remote save error (shown in the UI), if any. */
  syncError: string | null;
  isFavourite: (kind: FavouriteKind, id: string) => boolean;
  toggle: (item: Omit<FavouriteItem, 'addedAt'>) => boolean;
  remove: (kind: FavouriteKind, id: string) => void;
  /** Replace everything (used when loading the account's favourites). */
  replaceAll: (items: FavouriteItem[]) => void;
}

/**
 * Favourites. Guests: saved on this device. Signed in: also saved to the
 * account (optimistic; reverted if the save fails).
 */
export const useFavourites = create<FavouritesState>()(
  persist(
    (set, get) => {
      const apply = (op: FavouriteOp, revert: () => void) => {
        if (!remote) return;
        remote(op)
          .then(() => set({ syncError: null }))
          .catch((e: Error) => {
            revert();
            set({ syncError: e.message || 'Could not save to your account.' });
          });
      };
      return {
        items: [],
        syncError: null,
        isFavourite: (kind, id) => get().items.some((i) => i.kind === kind && i.id === id),
        toggle: (item) => {
          const exists = get().isFavourite(item.kind, item.id);
          const before = get().items;
          if (exists) {
            set({ items: before.filter((i) => !(i.kind === item.kind && i.id === item.id)) });
            apply({ type: 'remove', kind: item.kind, id: item.id }, () => set({ items: before }));
          } else {
            const added = { ...item, addedAt: new Date().toISOString() };
            set({ items: [...before, added] });
            apply({ type: 'add', item: added }, () => set({ items: before }));
          }
          return !exists;
        },
        remove: (kind, id) => {
          const before = get().items;
          set({ items: before.filter((i) => !(i.kind === kind && i.id === id)) });
          apply({ type: 'remove', kind, id }, () => set({ items: before }));
        },
        replaceAll: (items) => set({ items, syncError: null }),
      };
    },
    {
      name: 'courtside:favourites',
      version: 1,
      storage: createJSONStorage(safeStorage),
      partialize: (s) => ({ items: s.items }),
    },
  ),
);
