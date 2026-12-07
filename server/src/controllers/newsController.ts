import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getNews } from '../services/newsService';
import { ok } from '../utils/respond';

const NewsQuery = z.object({
  tag: z.enum(['nba', 'wnba', 'ncaa', 'europe', 'international']).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(30),
});

/** GET /api/news?tag=nba&limit=30 */
export const listNews: RequestHandler = async (req, res, next) => {
  try {
    const q = NewsQuery.parse(req.query);
    const r = await getNews(q);
    const warnings = r.failedPublishers.map((p) => `${p} headlines could not be loaded right now.`);
    res.set('Cache-Control', 'public, max-age=120');
    res.json(ok(r.articles, r.sources, warnings.length > 0, warnings));
  } catch (err) {
    next(err);
  }
};
