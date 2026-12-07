import { env } from '../../config/env';
import { DAY } from '../../utils/cache';
import { fetchJson } from '../../utils/http';
import { limiters } from './providers';
import { cachedSource, httpsOrNull } from './shared';

/**
 * TheSportsDB (free key) — used for imagery and descriptive metadata only.
 * Free-key caps make it unsuitable for fixtures/standings (docs/DATA_SOURCES.md).
 */

const base = () => `https://www.thesportsdb.com/api/v1/json/${env.THESPORTSDB_API_KEY}`;

interface TsdbLeague {
  idLeague: string;
  strLeague: string;
  strBadge?: string | null;
  strLogo?: string | null;
}

/** League badge URL, cached for a week. Returns null rather than throwing. */
export async function getLeagueBadge(leagueId: string): Promise<string | null> {
  if (!/^\d{1,8}$/.test(leagueId)) return null;
  try {
    const r = await cachedSource(
      'thesportsdb',
      `league:${leagueId}`,
      async () => (await fetchJson<{ leagues?: TsdbLeague[] | null }>(`${base()}/lookupleague.php?id=${leagueId}`, { provider: 'thesportsdb', limiter: limiters.thesportsdb, retries: 1 })).leagues?.[0] ?? null,
      { ttlMs: 7 * DAY, staleMs: 30 * DAY },
    );
    return httpsOrNull(r.data?.strBadge ?? r.data?.strLogo);
  } catch {
    return null;
  }
}
