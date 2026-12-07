import {
  decodeId,
  NOTIFICATION_TYPES,
  type Favourite,
  type FavouriteKind,
  type NotificationPreferences,
  type NotificationType,
  type UserPreferences,
} from '@courtside/shared';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { COMPETITIONS } from '../config/competitions';
import { AppError } from '../utils/errors';

/**
 * User-owned data in Supabase Postgres. Every call runs with the user's JWT,
 * so Row Level Security restricts it to their own rows; user_id is also set
 * explicitly so inserts satisfy the RLS `with check`.
 */

const TABLE: Record<FavouriteKind, { table: string; col: string; hasImage: boolean }> = {
  team: { table: 'favorite_teams', col: 'external_team_id', hasImage: true },
  player: { table: 'favorite_players', col: 'external_player_id', hasImage: true },
  league: { table: 'favorite_leagues', col: 'external_league_id', hasImage: false },
};

const DB_PROVIDERS = ['espn', 'euroleague', 'thesportsdb', 'sportscore', 'balldontlie'] as const;

function dbError(e: PostgrestError | null): void {
  if (!e) return;
  if (e.code === 'PGRST205' || e.code === '42P01') {
    throw new AppError(503, 'DATABASE_NOT_READY', 'The CourtSide database has not been set up yet.');
  }
  if (e.code === '42501' && /permission denied for table/i.test(e.message)) {
    // Missing table grants (see database/migrations/002_api_grants.sql), not an RLS denial.
    console.error('[db] missing grants:', e.message);
    throw new AppError(503, 'DATABASE_NOT_READY', 'The CourtSide database permissions have not been set up yet.');
  }
  console.error('[db]', e.code, e.message);
  throw new AppError(500, 'DATABASE_ERROR', 'Your data could not be saved right now.');
}

export function providerFor(kind: FavouriteKind, id: string): (typeof DB_PROVIDERS)[number] {
  if (kind === 'league') {
    const p = COMPETITIONS.find((c) => c.id === id)?.primaryProvider;
    if (p && (DB_PROVIDERS as readonly string[]).includes(p)) return p as (typeof DB_PROVIDERS)[number];
    throw new AppError(400, 'VALIDATION_ERROR', 'Unknown competition.');
  }
  const parsed = decodeId(id);
  if (!parsed || !(DB_PROVIDERS as readonly string[]).includes(parsed.provider)) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid id.');
  return parsed.provider as (typeof DB_PROVIDERS)[number];
}

interface Row {
  display_name: string | null;
  image_url?: string | null;
  created_at: string;
  [k: string]: unknown;
}

export async function listFavourites(db: SupabaseClient): Promise<Favourite[]> {
  const out: Favourite[] = [];
  for (const kind of Object.keys(TABLE) as FavouriteKind[]) {
    const t = TABLE[kind];
    const { data, error } = await db.from(t.table).select(`${t.col}, display_name, ${t.hasImage ? 'image_url, ' : ''}created_at`).order('created_at');
    dbError(error);
    for (const r of (data ?? []) as unknown as Row[]) {
      const id = String(r[t.col]);
      out.push({ kind, id, name: r.display_name ?? id, imageUrl: r.image_url ?? null, addedAt: r.created_at });
    }
  }
  return out.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
}

export async function upsertFavourites(db: SupabaseClient, userId: string, items: Array<Omit<Favourite, 'addedAt'> & { addedAt?: string }>): Promise<void> {
  for (const kind of Object.keys(TABLE) as FavouriteKind[]) {
    const t = TABLE[kind];
    const rows = items
      .filter((i) => i.kind === kind)
      .map((i) => ({
        user_id: userId,
        [t.col]: i.id,
        provider: providerFor(kind, i.id),
        display_name: i.name.slice(0, 120),
        ...(t.hasImage ? { image_url: i.imageUrl } : {}),
        ...(i.addedAt ? { created_at: i.addedAt } : {}),
      }));
    if (!rows.length) continue;
    const { error } = await db.from(t.table).upsert(rows, { onConflict: `user_id,${t.col}`, ignoreDuplicates: true });
    dbError(error);
  }
}

export async function removeFavourite(db: SupabaseClient, kind: FavouriteKind, id: string): Promise<void> {
  const t = TABLE[kind];
  const { error } = await db.from(t.table).delete().eq(t.col, id);
  dbError(error);
}

const DEFAULT_PREFS: UserPreferences = { timezone: null, theme: 'dark', language: 'en' };

export async function getPreferences(db: SupabaseClient): Promise<UserPreferences> {
  const { data, error } = await db.from('user_preferences').select('timezone, theme, language').maybeSingle();
  dbError(error);
  return data ? { timezone: data.timezone ?? null, theme: data.theme ?? 'dark', language: data.language ?? 'en' } : DEFAULT_PREFS;
}

export async function savePreferences(db: SupabaseClient, userId: string, p: Partial<UserPreferences>): Promise<UserPreferences> {
  const { error } = await db.from('user_preferences').upsert({ user_id: userId, ...p }, { onConflict: 'user_id' });
  dbError(error);
  return getPreferences(db);
}

/** Alerts are opt-in: every type defaults to off until the user switches it on. */
export const DEFAULT_NOTIFICATIONS: NotificationPreferences = Object.fromEntries(NOTIFICATION_TYPES.map((t) => [t, false])) as NotificationPreferences;

export async function getNotificationPrefs(db: SupabaseClient): Promise<NotificationPreferences> {
  const { data, error } = await db.from('notification_preferences').select('notification_type, enabled');
  dbError(error);
  const out = { ...DEFAULT_NOTIFICATIONS };
  for (const r of data ?? []) if ((NOTIFICATION_TYPES as readonly string[]).includes(r.notification_type)) out[r.notification_type as NotificationType] = Boolean(r.enabled);
  return out;
}

export async function saveNotificationPrefs(db: SupabaseClient, userId: string, p: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
  const rows = Object.entries(p).map(([notification_type, enabled]) => ({ user_id: userId, notification_type, enabled }));
  if (rows.length) {
    const { error } = await db.from('notification_preferences').upsert(rows, { onConflict: 'user_id,notification_type' });
    dbError(error);
  }
  return getNotificationPrefs(db);
}
