import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getCompetitions, getGames, getStandings } from '../services/sports/sportsDataService';
import { findCompetition } from '../config/competitions';
import { NotFoundError } from '../utils/errors';
import { ok } from '../utils/respond';
import { localDayWindow } from '../utils/time';
import { DateKey, LeagueId, Timezone } from './validators';

export const listLeagues: RequestHandler = async (_req, res, next) => {
  try {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(ok(await getCompetitions()));
  } catch (err) {
    next(err);
  }
};

const Params = z.object({ id: LeagueId });

export const getLeague: RequestHandler = async (req, res, next) => {
  try {
    const { id } = Params.parse(req.params);
    const league = (await getCompetitions()).find((c) => c.id === id);
    if (!league) throw new NotFoundError(`Competition "${id}" is not available`);
    res.json(ok(league));
  } catch (err) {
    next(err);
  }
};

export const leagueStandings: RequestHandler = async (req, res, next) => {
  try {
    const { id } = Params.parse(req.params);
    const s = await getStandings(id);
    res.json(ok(s, [s.source]));
  } catch (err) {
    next(err);
  }
};

const MAX_RANGE_DAYS = 14;
const GamesQuery = z
  .object({ date: DateKey.optional(), from: DateKey.optional(), to: DateKey.optional(), tz: Timezone.default('UTC') })
  .refine((q) => !q.from === !q.to, { message: 'from and to must be given together' })
  .refine((q) => !q.from || !q.to || (q.from <= q.to && (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 < MAX_RANGE_DAYS), {
    message: `from must not be after to, and the range is limited to ${MAX_RANGE_DAYS} days`,
  });

export const leagueGames: RequestHandler = async (req, res, next) => {
  try {
    const { id } = Params.parse(req.params);
    const q = GamesQuery.parse(req.query);
    const window = q.from && q.to
      ? { from: localDayWindow(q.from, q.tz).from, to: localDayWindow(q.to, q.tz).to }
      : localDayWindow(q.date ?? new Intl.DateTimeFormat('en-CA', { timeZone: q.tz }).format(new Date()), q.tz);
    if (!findCompetition(id)) throw new NotFoundError(`Competition "${id}" is not available`);
    const r = await getGames(window, [id]);
    res.set('Cache-Control', 'no-cache');
    res.json(ok(r.games, r.sources, r.partial, r.warnings));
  } catch (err) {
    next(err);
  }
};
