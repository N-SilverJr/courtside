import { encodeId, type Game, type GameStatus, type SourceMeta } from '@courtside/shared';
import { COMPETITIONS } from '../../config/competitions';
import { env } from '../../config/env';
import { fetchJson } from '../../utils/http';
import { limiters } from './providers';
import { cachedSource, competitionRef, gamesCachePolicy, inWindow, type Sourced, type TimeWindow } from './shared';

/**
 * BALLDONTLIE free tier: NBA teams/players/games only (5 req/min).
 * Used as the NBA schedule/score fallback when ENABLE_ESPN=false.
 * NOTE: verified against the published docs only — no key was available
 * during development (see docs/DATA_SOURCES.md).
 */

export interface BdlTeam {
  id: number;
  abbreviation: string;
  city: string;
  full_name: string;
  name: string;
}
export interface BdlGame {
  id: number;
  date: string; // YYYY-MM-DD
  datetime?: string | null; // ISO start
  season: number;
  status: string; // "Final", "1st Qtr", "Halftime", or an ISO start time when scheduled
  period: number;
  time: string | null; // e.g. "5:32" / "Final" / null
  postseason: boolean;
  home_team: BdlTeam;
  visitor_team: BdlTeam;
  home_team_score: number;
  visitor_team_score: number;
}

export function mapBdlStatus(g: Pick<BdlGame, 'status' | 'period'>): GameStatus {
  const s = g.status.trim();
  if (/^final/i.test(s)) return 'finished';
  if (/half/i.test(s)) return 'halftime';
  if (/postponed/i.test(s)) return 'postponed';
  if (/cancel/i.test(s)) return 'cancelled';
  if (/qtr|ot/i.test(s) || g.period > 0) return g.period > 4 ? 'overtime' : 'live';
  return 'scheduled';
}

export function normalizeBdlGame(g: BdlGame, source: SourceMeta): Game {
  const nba = COMPETITIONS.find((c) => c.id === 'nba')!;
  const status = mapBdlStatus(g);
  const started = status !== 'scheduled' && status !== 'postponed' && status !== 'cancelled';
  const done = status === 'finished';
  const start = g.datetime ?? (/^\d{4}-\d{2}-\d{2}T/.test(g.status) ? g.status : `${g.date}T00:00:00Z`);
  const team = (t: BdlTeam, score: number, other: number) => ({
    id: encodeId('balldontlie', 'nba', t.id),
    name: t.full_name,
    shortName: t.name,
    abbreviation: t.abbreviation,
    logoUrl: null,
    score: started ? score : null,
    periodScores: null, // not on the free tier
    winner: done ? score > other : null,
    record: null,
  });
  const period = started && g.period > 0 ? g.period : null;
  return {
    id: encodeId('balldontlie', 'nba', g.id),
    provider: 'balldontlie',
    competition: competitionRef(nba),
    season: String(g.season),
    startTime: new Date(start).toISOString(),
    startTimeConfirmed: Boolean(g.datetime) || /^\d{4}-\d{2}-\d{2}T/.test(g.status),
    status,
    statusDetail: g.status,
    period,
    periodLabel: period ? (period > 4 ? (period === 5 ? 'OT' : `${period - 4}OT`) : `Q${period}`) : null,
    clock: (status === 'live' || status === 'overtime') && g.time && /\d:\d\d/.test(g.time) ? g.time.trim() : null,
    home: team(g.home_team, g.home_team_score, g.visitor_team_score),
    away: team(g.visitor_team, g.visitor_team_score, g.home_team_score),
    venue: null,
    detail: { boxScore: false, playByPlay: false, teamStats: false },
    source,
  };
}

export const ballDontLieAvailable = () => Boolean(env.BALLDONTLIE_API_KEY);

export async function getGames(w: TimeWindow): Promise<Sourced<Game[]>> {
  const days = new Set<string>();
  for (let t = w.from.getTime() - 86_400_000; t <= w.to.getTime(); t += 86_400_000) days.add(new Date(t).toISOString().slice(0, 10));
  const qs = [...days].map((d) => `dates[]=${d}`).join('&');
  const r = await cachedSource(
    'balldontlie',
    `games:${[...days].join(',')}`,
    async () => (await fetchJson<{ data: BdlGame[] }>(`https://api.balldontlie.io/v1/games?${qs}&per_page=100`, {
      provider: 'balldontlie',
      limiter: limiters.balldontlie,
      headers: { Authorization: env.BALLDONTLIE_API_KEY! },
    })).data,
    (games) => gamesCachePolicy(games.map((g) => ({ status: mapBdlStatus(g), startTime: g.datetime ?? `${g.date}T00:00:00Z` }))),
  );
  return { data: r.data.map((g) => normalizeBdlGame(g, r.source)).filter((g) => inWindow(g.startTime, w)), source: r.source };
}

export async function getGame(id: string): Promise<Game | null> {
  if (!/^\d{1,12}$/.test(id) || !ballDontLieAvailable()) return null;
  const r = await cachedSource(
    'balldontlie',
    `game:${id}`,
    async () => (await fetchJson<{ data: BdlGame }>(`https://api.balldontlie.io/v1/games/${id}`, {
      provider: 'balldontlie',
      limiter: limiters.balldontlie,
      headers: { Authorization: env.BALLDONTLIE_API_KEY! },
    })).data,
    (g) => gamesCachePolicy([{ status: mapBdlStatus(g), startTime: g.datetime ?? `${g.date}T00:00:00Z` }]),
  );
  return normalizeBdlGame(r.data, r.source);
}
