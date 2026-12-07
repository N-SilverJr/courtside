import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getGameDetail, getGames, getLiveGames } from '../services/sports/sportsDataService';
import { ok } from '../utils/respond';
import { localDayWindow } from '../utils/time';
import { DateKey, EntityIdParam, LeagueList, Timezone } from './validators';

const GamesQuery = z.object({
  date: DateKey.optional(),
  tz: Timezone.default('UTC'),
  league: LeagueList.optional(),
});

function todayIn(tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** GET /api/games?date=YYYY-MM-DD&tz=Area/City&league=nba,euroleague */
export const listGames: RequestHandler = async (req, res, next) => {
  try {
    const q = GamesQuery.parse(req.query);
    const date = q.date ?? todayIn(q.tz);
    const r = await getGames(localDayWindow(date, q.tz), q.league);
    res.set('Cache-Control', 'no-cache');
    res.json(ok(r.games, r.sources, r.partial, r.warnings));
  } catch (err) {
    next(err);
  }
};

/** GET /api/games/live */
export const liveGames: RequestHandler = async (_req, res, next) => {
  try {
    const r = await getLiveGames();
    res.set('Cache-Control', 'no-cache');
    res.json(ok(r.games, r.sources, r.partial, r.warnings));
  } catch (err) {
    next(err);
  }
};

const IdParams = z.object({ id: EntityIdParam });

/** GET /api/games/:id — full match-centre payload */
export const gameDetail: RequestHandler = async (req, res, next) => {
  try {
    const { id } = IdParams.parse(req.params);
    const d = await getGameDetail(id);
    res.set('Cache-Control', 'no-cache');
    res.json(ok(d, [d.game.source]));
  } catch (err) {
    next(err);
  }
};

/** GET /api/games/:id/boxscore */
export const gameBoxScore: RequestHandler = async (req, res, next) => {
  try {
    const { id } = IdParams.parse(req.params);
    const d = await getGameDetail(id);
    res.json(ok(d.boxScore, d.boxScore.available ? [d.boxScore.source] : [d.game.source]));
  } catch (err) {
    next(err);
  }
};

/** GET /api/games/:id/stats — team totals only */
export const gameTeamStats: RequestHandler = async (req, res, next) => {
  try {
    const { id } = IdParams.parse(req.params);
    const d = await getGameDetail(id);
    const data = d.boxScore.available
      ? { available: true as const, source: d.boxScore.source, data: { home: d.boxScore.data.home.totals, away: d.boxScore.data.away.totals } }
      : d.boxScore;
    res.json(ok(data, [d.game.source]));
  } catch (err) {
    next(err);
  }
};
