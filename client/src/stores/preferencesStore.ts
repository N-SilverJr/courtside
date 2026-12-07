import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '@/utils/storage';
import { deviceTimezone, isValidTimezone } from '@/utils/format';

let remote: ((tz: string | null) => Promise<void>) | null = null;
/** Set by the account sync layer while signed in. */
export function setPreferencesRemote(fn: typeof remote): void {
  remote = fn;
}

interface PreferencesState {
  /** IANA timezone; null = follow the device. */
  timezone: string | null;
  setTimezone: (tz: string | null) => void;
}

/** Guest preferences persisted to localStorage (synced to Supabase in Phase 6). */
export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      timezone: null,
      setTimezone: (tz) => {
        const next = tz && isValidTimezone(tz) ? tz : null;
        set({ timezone: next });
        remote?.(next).catch(() => undefined); // local choice still applies if the save fails
      },
    }),
    { name: 'courtside:preferences', version: 1, storage: createJSONStorage(safeStorage) },
  ),
);

/** Effective timezone (user choice or device). */
export function useTimezone(): string {
  const tz = usePreferences((s) => s.timezone);
  return tz ?? deviceTimezone();
}
