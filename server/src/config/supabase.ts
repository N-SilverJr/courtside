import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { env } from './env';

/** Accounts are enabled only when Supabase is configured. */
export const authEnabled = () => Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);

/**
 * A Supabase client that acts AS the signed-in user (their JWT), so every
 * query is subject to Row Level Security. No service-role key is needed.
 */
export function userClient(accessToken: string): SupabaseClient {
  return createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type TokenVerifier = (token: string) => Promise<User | null>;

const verified = new Map<string, { user: User; until: number }>();
const VERIFY_TTL_MS = 60_000;

/** Validates the JWT with Supabase Auth (handles revocation), cached for 60 s. */
let verifier: TokenVerifier = async (token) => {
  const key = createHash('sha256').update(token).digest('hex');
  const hit = verified.get(key);
  if (hit && hit.until > Date.now()) return hit.user;
  const { data, error } = await userClient(token).auth.getUser(token);
  if (error || !data.user) return null;
  verified.set(key, { user: data.user, until: Date.now() + VERIFY_TTL_MS });
  if (verified.size > 5000) verified.clear();
  return data.user;
};

export const verifyToken: TokenVerifier = (t) => verifier(t);

/** Tests only. */
export function setTokenVerifier(v: TokenVerifier): void {
  verifier = v;
}
