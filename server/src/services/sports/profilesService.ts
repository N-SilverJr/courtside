import { decodeId, type Game, type PlayerGameLogEntry, type PlayerProfile, type RosterEntry, type TeamProfile } from '@courtside/shared';
import { findCompetition, type CompetitionConfig } from '../../config/competitions';
import { AppError, NotFoundError } from '../../utils/errors';
import * as espn from './espnProfilesService';
import * as el from './euroleagueProfilesService';
import type { Sourced } from './shared';

/**
 * Routes team/player profile requests by global id. Leagues served only by
 * SportScore or BALLDONTLIE have no free profile data, and say so.
 */

const unsupported = (what: string) =>
  new AppError(404, 'PROFILE_UNAVAILABLE', `${what} profiles are not available for this league from free data sources.`);

type Route = { kind: 'espn'; c: CompetitionConfig; ext: string } | { kind: 'euroleague'; ext: string };

function route(id: string, expectScope: 'club' | 'person', what: 'Team' | 'Player'): Route {
  const p = decodeId(id);
  if (!p) throw new NotFoundError(`${what} not found`);
  if (p.provider === 'espn') {
    const c = findCompetition(p.scope);
    if (!c || c.primaryProvider !== 'espn') throw new NotFoundError(`${what} not found`);
    return { kind: 'espn', c, ext: p.externalId };
  }
  if (p.provider === 'euroleague' && p.scope === expectScope) return { kind: 'euroleague', ext: p.externalId };
  if (p.provider === 'sportscore' || p.provider === 'balldontlie') throw unsupported(what);
  throw new NotFoundError(`${what} not found`);
}

export function getTeamProfile(id: string): Promise<TeamProfile> {
  const r = route(id, 'club', 'Team');
  return r.kind === 'espn' ? espn.getTeam(r.c, r.ext) : el.getTeam(r.ext);
}

export function getTeamRoster(id: string): Promise<Sourced<RosterEntry[]>> {
  const r = route(id, 'club', 'Team');
  return r.kind === 'espn' ? espn.getRoster(r.c, r.ext) : el.getRoster(r.ext);
}

export function getTeamGames(id: string): Promise<Sourced<Game[]>> {
  const r = route(id, 'club', 'Team');
  return r.kind === 'espn' ? espn.getTeamGames(r.c, r.ext) : el.getTeamGames(r.ext);
}

export function getPlayerProfile(id: string): Promise<PlayerProfile> {
  const r = route(id, 'person', 'Player');
  return r.kind === 'espn' ? espn.getPlayer(r.c, r.ext) : el.getPlayer(r.ext);
}

export async function getPlayerGameLog(id: string): Promise<Sourced<PlayerGameLogEntry[]>> {
  const r = route(id, 'person', 'Player');
  if (r.kind === 'euroleague') throw new AppError(404, 'GAMELOG_UNAVAILABLE', el.GAME_LOG_UNAVAILABLE);
  return espn.getGameLog(r.c, r.ext);
}
