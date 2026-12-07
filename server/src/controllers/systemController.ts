import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getProviderStatuses } from '../services/sports/providers';
import { ok } from '../utils/respond';

const startedAt = Date.now();

export const health: RequestHandler = (_req, res) => {
  res.json(ok({ status: 'ok', uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) }));
};

const ProvidersQuery = z.object({ probe: z.enum(['true', 'false']).default('false') });

export const providers: RequestHandler = async (req, res, next) => {
  try {
    const { probe } = ProvidersQuery.parse(req.query);
    res.json(ok(await getProviderStatuses(probe === 'true')));
  } catch (err) {
    next(err);
  }
};
