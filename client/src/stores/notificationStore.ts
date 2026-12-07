import type { NotificationPreferences, NotificationType } from '@courtside/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/storage';

export interface AlertItem {
  key: string; // `${gameId}:${event}` — also the dedupe key
  type: NotificationType;
  title: string;
  body: string;
  gameId: string;
  at: string;
  read: boolean;
}

/** Alerts are opt-in: everything starts switched off. */
export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  game_starting_soon: false,
  game_started: false,
  halftime: false,
  final_score: false,
  favorite_team_result: false,
  favorite_player_performance: false,
};

let remote: ((p: Partial<NotificationPreferences>) => Promise<void>) | null = null;
export function setNotificationsRemote(fn: typeof remote): void {
  remote = fn;
}

interface NotificationState {
  prefs: NotificationPreferences;
  /** Alerts already delivered (dedupe across reloads); newest first, max 30. */
  history: AlertItem[];
  setPref: (type: NotificationType, on: boolean) => void;
  replacePrefs: (p: NotificationPreferences) => void;
  push: (a: Omit<AlertItem, 'read' | 'at'>) => boolean;
  markAllRead: () => void;
  clear: () => void;
}

export const useNotifications = create<NotificationState>()(
  persist(
    (set, get) => ({
      prefs: DEFAULT_NOTIFICATION_PREFS,
      history: [],
      setPref: (type, on) => {
        const before = get().prefs;
        set({ prefs: { ...before, [type]: on } });
        remote?.({ [type]: on }).catch(() => set({ prefs: before }));
      },
      replacePrefs: (p) => set({ prefs: { ...DEFAULT_NOTIFICATION_PREFS, ...p } }),
      push: (a) => {
        if (get().history.some((h) => h.key === a.key)) return false;
        set({ history: [{ ...a, at: new Date().toISOString(), read: false }, ...get().history].slice(0, 30) });
        return true;
      },
      markAllRead: () => set({ history: get().history.map((h) => ({ ...h, read: true })) }),
      clear: () => set({ history: [] }),
    }),
    { name: 'courtside:notifications', version: 1, storage: createJSONStorage(safeStorage) },
  ),
);
