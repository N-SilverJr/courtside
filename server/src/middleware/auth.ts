import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { RequestHandler } from 'express';
import { authEnabled, userClient, verifyToken } from '../config/supabase';
import { AppError } from '../utils/errors';

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
    db?: SupabaseClient;
  }
}

/** Requires a valid Supabase session; attaches req.user and an RLS-scoped req.db. */
export const requireUser: RequestHandler = async (req, _res, next) => {
  try {
    if (!authEnabled()) throw new AppError(503, 'AUTH_NOT_CONFIGURED', 'Accounts are not configured on this server.');
    const header = req.headers.authorization ?? '';
    const m = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(header);
    if (!m) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    const user = await verifyToken(m[1]);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
    req.user = user;
    req.db = userClient(m[1]);
    next();
  } catch (err) {
    next(err);
  }
};
