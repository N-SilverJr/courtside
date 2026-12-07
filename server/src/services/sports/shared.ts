import type { CompetitionRef, Game, GameStatus, ProviderId, SourceMeta } from '@courtside/shared';
import type { CompetitionConfig } from '../../config/competitions';
import { providerCache, type CacheOptions } from '../../utils/cache';

/** Result of an adapter call: data plus provenance. */
export interface Sourced<T> {
  data: T;
  source: SourceMeta;
}

/** UTC time window [from, to). */
export interface TimeWindow {
  from: Date;
  to: Date;
}

/** Load through the shared provider cache and attach SourceMeta. */
export async function cachedSource<T>(
  provider: ProviderId,
  key: string,
  loader: () => Promise<T>,
  options: CacheOptions | ((value: T) => CacheOptions),
): Promise<Sourced<T>> {
  const r = await providerCache.getOrLoad(`${provider}:${key}`, loader, options);
  return { data: r.value, source: { provider, fetchedAt: new Date(r.fetchedAt).toISOString(), stale: r.stale } };
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

const IN_PROGRESS: GameStatus[] = ['live', 'halftime', 'quarter_break', 'overtime'];

/**
 * Cache policy for a list of games: refresh fast only while something is (or
 * is about to be) live; past days barely change; never cache live data long.
 */
export function gamesCachePolicy(games: Array<Pick<Game, 'status' | 'startTime'>>, now = Date.now()): CacheOptions {
  if (games.some((g) => IN_PROGRESS.includes(g.status))) return { ttlMs: 20 * SECOND, staleMs: 2 * MINUTE };
  const soon = games.some((g) => {
    const t = Date.parse(g.startTime);
    return g.status === 'scheduled' && t - now < 30 * MINUTE && now - t < 4 * HOUR;
  });
  if (soon) return { ttlMs: 60 * SECOND, staleMs: 2 * MINUTE };
  const allDone = games.length > 0 && games.every((g) => g.status === 'finished' || g.status === 'cancelled' || g.status === 'postponed');
  if (allDone) return { ttlMs: 6 * HOUR, staleMs: 7 * 24 * HOUR };
  return { ttlMs: 5 * MINUTE, staleMs: 24 * HOUR };
}

export function inWindow(iso: string, w: TimeWindow): boolean {
  const t = Date.parse(iso);
  return t >= w.from.getTime() && t < w.to.getTime();
}

/** Parse an integer-ish value; anything else becomes null (never 0). */
export function toInt(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : null;
  if (typeof v === 'string' && /^-?\+?\d+(\.\d+)?$/.test(v.trim())) return Math.round(Number(v.replace('+', '')));
  return null;
}

export function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const n = Number(v.replace(/[%+,]/g, '').trim());
    return v.trim() !== '' && Number.isFinite(n) ? n : null;
  }
  return null;
}

/** "8-15" → { made: 8, attempted: 15 }. */
export function madeAttempted(v: unknown): { made: number; attempted: number } | null {
  if (typeof v !== 'string') return null;
  const m = /^(\d+)-(\d+)$/.exec(v.trim());
  return m ? { made: Number(m[1]), attempted: Number(m[2]) } : null;
}

/** "MILLER-MCINTYRE, CODI" → "Codi Miller-Mcintyre"; leaves mixed-case names alone. */
export function displayName(raw: string): string {
  const name = raw.trim();
  const flipped = name.includes(',') ? name.split(',').map((p) => p.trim()).reverse().join(' ') : name;
  if (flipped !== flipped.toUpperCase()) return flipped;
  return flipped.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

export function httpsOrNull(url: unknown): string | null {
  return typeof url === 'string' && /^https:\/\//i.test(url) ? url : null;
}

export function competitionRef(c: CompetitionConfig, logoUrl: string | null = null): CompetitionRef {
  return { id: c.id, name: c.name, shortName: c.shortName, logoUrl };
}
