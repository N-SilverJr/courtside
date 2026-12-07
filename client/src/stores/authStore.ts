import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';

interface AuthState {
  /** 'loading' until the stored session has been checked. */
  status: 'loading' | 'signed-in' | 'guest';
  session: Session | null;
  user: User | null;
  /** True after arriving from a password-recovery email link. */
  recovery: boolean;
  /** Problem syncing account data, if any. */
  syncError: string | null;
  set: (s: Partial<Omit<AuthState, 'set'>>) => void;
}

export const useAuth = create<AuthState>()((set) => ({
  status: 'loading',
  session: null,
  user: null,
  recovery: false,
  syncError: null,
  set: (s) => set(s),
}));

/** Current access token for API calls (null for guests). */
export const accessToken = () => useAuth.getState().session?.access_token ?? null;
