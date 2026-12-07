import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getPlayerGameLog, getPlayerProfile, getTeamGames, getTeamProfile, getTeamRoster } from '../services/sports/profilesService';
import { search } from '../services/sports/searchService';
import { ok } from '../utils/respond';
import { EntityIdParam, Timezone } from './validators';

const IdParams = z.object({ id: EntityIdParam });

const handler =
  <T>(load: (id: string) => Promise<T>, sourcesOf: (r: T) => Parameters<typeof ok>[1]): RequestHandler =>
  async (req, res, next) => {
    try {
      const { id } = IdParams.parse(req.params);
      const r = await load(id);
      res.json(ok(r, sourcesOf(r)));
    } catch (err) {
      next(err);
    }
  };

/** GET /api/teams/:id */
export const teamProfile = handler(getTeamProfile, (r) => [r.team.source]);

/** GET /api/teams/:id/roster */
export const teamRoster: RequestHandler = async (req, res, next) => {
  try {
    const { id } = IdParams.parse(req.params);
    const r = await getTeamRoster(id);
    res.json(ok(r.data, [r.source]));
  } catch (err) {
    next(err);
  }
};

/** GET /api/teams/:id/games — full current season schedule and results */
export const teamGames: RequestHandler = async (req, res, next) => {
  try {
    const { id } = IdParams.parse(req.params);
    const r = await getTeamGames(id);
    res.set('Cache-Control', 'no-cache');
    res.json(ok(r.data, [r.source]));
  } catch (err) {
    next(err);
  }
};

/** GET /api/players/:id */
export const playerProfile = handler(getPlayerProfile, (r) => [r.player.source]);

/** GET /api/players/:id/gamelog */
export const playerGameLog: RequestHandler = async (req, res, next) => {
  try {
    const { id } = IdParams.parse(req.params);
    const r = await getPlayerGameLog(id);
    res.json(ok(r.data, [r.source]));
  } catch (err) {
    next(err);
  }
};

const SearchQuery = z.object({ q: z.string().trim().min(2, 'Type at least 2 characters').max(60), tz: Timezone.default('UTC') });

/** GET /api/search?q=&tz= */
export const searchAll: RequestHandler = async (req, res, next) => {
  try {
    const { q, tz } = SearchQuery.parse(req.query);
    const r = await search(q, tz);
    res.json(ok(r.results, r.sources, r.warnings.length > 0, r.warnings));
  } catch (err) {
    next(err);
  }
};
