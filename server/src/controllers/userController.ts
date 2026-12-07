import { NOTIFICATION_TYPES } from '@courtside/shared';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import * as repo from '../repositories/userRepository';
import { ok } from '../utils/respond';
import { isValidTimezone } from '../utils/time';
import { EntityIdParam, LeagueId } from './validators';

const Kind = z.enum(['team', 'player', 'league']);
const HttpsUrl = z.string().max(500).regex(/^https:\/\//, 'Images must use https').nullable();

export const FavouriteBody = z
  .object({ kind: Kind, id: z.string().max(160), name: z.string().trim().min(1).max(120), imageUrl: HttpsUrl.default(null), addedAt: z.string().datetime().optional() })
  .superRefine((v, ctx) => {
    const okId = v.kind === 'league' ? LeagueId.safeParse(v.id).success : EntityIdParam.safeParse(v.id).success;
    if (!okId) ctx.addIssue({ code: 'custom', path: ['id'], message: 'Invalid id for this kind' });
  });

const SyncBody = z.object({ items: z.array(FavouriteBody).max(300) });

const route =
  (fn: RequestHandler): RequestHandler =>
  async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (err) {
      next(err);
    }
  };

/** GET /api/user/favorites */
export const listFavourites = route(async (req, res) => {
  res.json(ok(await repo.listFavourites(req.db!)));
});

/** POST /api/user/favorites */
export const addFavourite = route(async (req, res) => {
  const body = FavouriteBody.parse(req.body);
  await repo.upsertFavourites(req.db!, req.user!.id, [body]);
  res.status(201).json(ok(await repo.listFavourites(req.db!)));
});

/** POST /api/user/favorites/sync — merge a guest's local favourites on sign-in. */
export const syncFavourites = route(async (req, res) => {
  const { items } = SyncBody.parse(req.body);
  await repo.upsertFavourites(req.db!, req.user!.id, items);
  res.json(ok(await repo.listFavourites(req.db!)));
});

const DeleteParams = z.object({ kind: Kind, id: z.string().max(160) });

/** DELETE /api/user/favorites/:kind/:id */
export const deleteFavourite = route(async (req, res) => {
  const { kind, id } = DeleteParams.parse(req.params);
  await repo.removeFavourite(req.db!, kind, id);
  res.json(ok(await repo.listFavourites(req.db!)));
});

const PrefsBody = z
  .object({
    timezone: z.string().max(64).refine(isValidTimezone, 'Unknown timezone').nullable(),
    theme: z.enum(['dark', 'light', 'system']),
    language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  })
  .partial()
  .strict();

export const getPreferences = route(async (req, res) => {
  res.json(ok(await repo.getPreferences(req.db!)));
});

export const putPreferences = route(async (req, res) => {
  res.json(ok(await repo.savePreferences(req.db!, req.user!.id, PrefsBody.parse(req.body))));
});

const NotifBody = z.object(Object.fromEntries(NOTIFICATION_TYPES.map((t) => [t, z.boolean()])) as Record<(typeof NOTIFICATION_TYPES)[number], z.ZodBoolean>).partial().strict();

export const getNotifications = route(async (req, res) => {
  res.json(ok(await repo.getNotificationPrefs(req.db!)));
});

export const putNotifications = route(async (req, res) => {
  res.json(ok(await repo.saveNotificationPrefs(req.db!, req.user!.id, NotifBody.parse(req.body))));
});

/** GET /api/user/me */
export const me = route(async (req, res) => {
  const u = req.user!;
  res.json(ok({ id: u.id, email: u.email ?? null, createdAt: u.created_at }));
});
