import { encodeId, type Game, type GameStatus, type SourceMeta } from '@courtside/shared';
import { env } from '../../config/env';
import { MINUTE } from '../../utils/cache';
import { fetchJson } from '../../utils/http';
import { limiters } from './providers';
import { cachedSource, httpsOrNull, inWindow, toInt, type Sourced, type TimeWindow } from './shared';

/**
 * SportScore widget adapter: a rolling window of the latest basketball
 * matches across many competitions (cannot be queried by date).
 * Free tier REQUIRES the visible "Powered by SportScore" link, which the API
 * envelope adds to meta.attributions whenever this source is used.
 */

const URL = 'https://sportscore.com/api/widget/matches/?sport=basketball&limit=50';

export interface SportScoreMatch {
  home: string;
  away: string;
  home_logo?: string;
  away_logo?: string;
  home_score: string | null;
  away_score: string | null;
  status: string;
  status_text?: string;
  live_minute?: string | number | null;
  time: string;
  competition: string;
  competition_logo?: string;
  url?: string;
  home_slug?: string;
  away_slug?: string;
  competition_slug?: string;
  country?: string;
}

/** Competitions covered (with box scores etc.) by our primary providers. */
const COVERED = /\b(NBA|WNBA|NCAA|EuroLeague|EuroCup|G League)\b|National Basketball Association|National Collegiate|Women's National Basketball/i;

export function isCoveredElsewhere(competition: string): boolean {
  return COVERED.test(competition);
}

export function mapSportScoreStatus(s: string): GameStatus {
  switch (s.toLowerCase()) {
    case 'finished':
    case 'ended':
    case 'aet':
      return 'finished';
    case 'live':
    case 'inprogress':
    case 'in_progress':
      return 'live';
    case 'halftime':
      return 'halftime';
    case 'notstarted':
    case 'not_started':
    case 'scheduled':
    case 'upcoming':
      return 'scheduled';
    case 'postponed':
      return 'postponed';
    case 'cancelled':
    case 'canceled':
      return 'cancelled';
    default:
      return 'unavailable';
  }
}

function slugOf(m: SportScoreMatch): string {
  const fromUrl = m.url?.split('/').filter(Boolean).pop();
  const base = (fromUrl ?? `${m.home_slug}-vs-${m.away_slug}`).replace(/[^a-z0-9-]/gi, '');
  return `${base}~${m.time.slice(0, 10)}`;
}

export function normalizeSportScore(m: SportScoreMatch, source: SourceMeta): Game {
  const status = mapSportScoreStatus(m.status);
  const started = status !== 'scheduled' && status !== 'postponed' && status !== 'cancelled';
  const hs = started ? toInt(m.home_score) : null;
  const as = started ? toInt(m.away_score) : null;
  const done = status === 'finished' && hs !== null && as !== null;
  const team = (name: string, slug: string | undefined, logo: string | undefined, score: number | null, other: number | null) => ({
    id: encodeId('sportscore', 'team', (slug ?? name).replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'unknown'),
    name,
    shortName: null,
    abbreviation: null,
    logoUrl: httpsOrNull(logo),
    score,
    periodScores: null,
    winner: done ? (score as number) > (other as number) : null,
    record: null,
  });
  return {
    id: encodeId('sportscore', 'match', slugOf(m)),
    provider: 'sportscore',
    competition: { id: 'other', name: m.competition, shortName: m.competition, logoUrl: httpsOrNull(m.competition_logo) },
    season: null,
    startTime: new Date(m.time).toISOString(),
    startTimeConfirmed: true,
    status,
    statusDetail: m.status_text ?? null,
    period: null,
    periodLabel: null,
    clock: null, // SportScore does not supply a basketball game clock
    home: team(m.home, m.home_slug, m.home_logo, hs, as),
    away: team(m.away, m.away_slug, m.away_logo, as, hs),
    venue: null,
    detail: { boxScore: false, playByPlay: false, teamStats: false },
    source,
  };
}

async function latest(): Promise<Sourced<SportScoreMatch[]>> {
  return cachedSource(
    'sportscore',
    'matches:basketball',
    async () => (await fetchJson<{ matches?: SportScoreMatch[] }>(URL, {
      provider: 'sportscore',
      limiter: limiters.sportscore,
      headers: env.SPORTSCORE_API_KEY ? { 'X-Api-Key': env.SPORTSCORE_API_KEY } : {},
    })).matches ?? [],
    // Upstream caches 60 s; there's no point polling faster.
    (ms) => (ms.some((m) => mapSportScoreStatus(m.status) === 'live') ? { ttlMs: 60_000, staleMs: 3 * MINUTE } : { ttlMs: 3 * MINUTE, staleMs: 60 * MINUTE }),
  );
}

export async function getGames(w: TimeWindow): Promise<Sourced<Game[]>> {
  const r = await latest();
  const games = r.data
    .filter((m) => !isCoveredElsewhere(m.competition) && inWindow(m.time, w))
    .map((m) => normalizeSportScore(m, r.source));
  return { data: games, source: r.source };
}

/** SportScore has no per-match endpoint: look the match up in the latest window. */
export async function findGame(externalId: string): Promise<Game | null> {
  const r = await latest();
  const m = r.data.find((x) => slugOf(x) === externalId);
  return m ? normalizeSportScore(m, r.source) : null;
}
