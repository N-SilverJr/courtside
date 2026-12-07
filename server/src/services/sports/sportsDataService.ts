import { decodeId, IN_PROGRESS_STATUSES, type Competition, type Game, type GameDetail, type SourceMeta, type Standings } from '@courtside/shared';
import { enabledCompetitions, enabledConfigs, findCompetition, type CompetitionConfig } from '../../config/competitions';
import { AppError, NotFoundError } from '../../utils/errors';
import * as bdl from './ballDontLieService';
import * as espn from './espnService';
import * as euroleague from './euroleagueService';
import type { TimeWindow } from './shared';
import * as sportscore from './sportScoreService';
import { getLeagueBadge } from './sportsDbService';

/**
 * Routes each request to the provider that serves the competition and
 * merges results. Components/controllers never talk to adapters directly.
 */

export interface GamesResult {
  games: Game[];
  sources: SourceMeta[];
  partial: boolean;
  warnings: string[];
}

async function gamesFor(c: CompetitionConfig, w: TimeWindow) {
  switch (c.primaryProvider) {
    case 'espn':
      return espn.getGames(c, w);
    case 'euroleague':
      return euroleague.getGames(c, w);
    case 'sportscore':
      return sportscore.getGames(w);
    case 'balldontlie':
      return bdl.getGames(w);
    default:
      throw new Error(`No games adapter for ${c.primaryProvider}`);
  }
}

/** Merge per-provider SourceMeta: oldest fetch wins, stale if any part is stale. */
export function mergeSources(list: SourceMeta[]): SourceMeta[] {
  const by = new Map<string, SourceMeta>();
  for (const s of list) {
    const prev = by.get(s.provider);
    if (!prev) by.set(s.provider, { ...s });
    else by.set(s.provider, { provider: s.provider, fetchedAt: prev.fetchedAt < s.fetchedAt ? prev.fetchedAt : s.fetchedAt, stale: prev.stale || s.stale });
  }
  return [...by.values()];
}

export async function getGames(w: TimeWindow, competitionIds?: string[]): Promise<GamesResult> {
  const configs = enabledConfigs().filter((c) => !competitionIds?.length || competitionIds.includes(c.id));
  const settled = await Promise.allSettled(configs.map((c) => gamesFor(c, w)));
  const games: Game[] = [];
  const sources: SourceMeta[] = [];
  const warnings: string[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      games.push(...r.value.data);
      sources.push(r.value.source);
    } else {
      warnings.push(`${configs[i].name} games could not be loaded right now.`);
      console.warn(`[games] ${configs[i].id}:`, r.reason instanceof Error ? r.reason.message : r.reason);
    }
  });
  const order = new Map(configs.map((c, i) => [c.id, i]));
  games.sort((a, b) => (order.get(a.competition.id) ?? 99) - (order.get(b.competition.id) ?? 99) || a.startTime.localeCompare(b.startTime));
  return { games, sources: mergeSources(sources), partial: warnings.length > 0, warnings };
}

/** In-progress games from the last few hours. */
export async function getLiveGames(now = Date.now()): Promise<GamesResult> {
  const r = await getGames({ from: new Date(now - 5 * 3_600_000), to: new Date(now + 15 * 60_000) });
  return { ...r, games: r.games.filter((g) => IN_PROGRESS_STATUSES.includes(g.status)) };
}

export async function getGameDetail(id: string): Promise<GameDetail> {
  const parsed = decodeId(id);
  if (!parsed) throw new NotFoundError('Game not found');
  const { provider, scope, externalId } = parsed;

  if (provider === 'espn') {
    const c = findCompetition(scope);
    if (!c || c.primaryProvider !== 'espn') throw new NotFoundError('Game not found');
    return espn.getGameDetail(c, externalId);
  }
  if (provider === 'euroleague') return euroleague.getGameDetail(scope, externalId);

  const basic = provider === 'sportscore' && scope === 'match' ? await sportscore.findGame(externalId) : provider === 'balldontlie' ? await bdl.getGame(externalId) : null;
  if (!basic) {
    throw new NotFoundError(provider === 'sportscore' ? 'This game is no longer in SportScore’s recent results window.' : 'Game not found');
  }
  const reason = `${provider === 'sportscore' ? 'SportScore' : 'BALLDONTLIE’s free tier'} does not provide this for free.`;
  return {
    game: basic,
    info: { venue: basic.venue, attendance: null, officials: null },
    boxScore: { available: false, reason },
    playByPlay: { available: false, reason },
    highlights: { available: false, reason },
  };
}

export async function getStandings(competitionId: string): Promise<Standings> {
  const c = findCompetition(competitionId);
  if (!c) throw new NotFoundError(`Competition "${competitionId}" is not available`);
  if (!c.capabilities.standings) {
    throw new AppError(404, 'STANDINGS_UNAVAILABLE', `Standings are not available for ${c.name} from free data sources.`);
  }
  if (c.primaryProvider === 'espn') return espn.getStandings(c);
  if (c.primaryProvider === 'euroleague') return euroleague.getStandings(c);
  throw new AppError(404, 'STANDINGS_UNAVAILABLE', `Standings are not available for ${c.name}.`);
}

/** Competitions with logos (TheSportsDB badges, cached for a week). */
export async function getCompetitions(): Promise<Competition[]> {
  const list = enabledCompetitions();
  const configs = new Map(enabledConfigs().map((c) => [c.id, c]));
  return Promise.all(
    list.map(async (c) => {
      const tsdb = configs.get(c.id)?.providerKeys.thesportsdb;
      return tsdb ? { ...c, logoUrl: await getLeagueBadge(tsdb) } : c;
    }),
  );
}
