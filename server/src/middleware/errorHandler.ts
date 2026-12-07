import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorBody } from '@courtside/shared';
import { env } from '../config/env';
import { AppError, RateLimitedError, UpstreamError } from '../utils/errors';

export const notFound: RequestHandler = (req, res) => {
  const body: ApiErrorBody = {
    error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}`, requestId: req.id },
  };
  res.status(404).json(body);
};

/** Central error handler. Never leaks stack traces or provider internals in production. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong.';
  let details: unknown;

  if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Invalid request parameters.';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof RateLimitedError) {
    status = 503;
    code = 'PROVIDER_BUSY';
    message = 'The data provider is busy. Please try again shortly.';
  } else if (err instanceof UpstreamError) {
    status = 502;
    code = 'PROVIDER_ERROR';
    message = 'The data provider is unavailable right now.';
  }

  if (status >= 500) {
    console.error(`[${req.id}] ${req.method} ${req.originalUrl}:`, err);
  }

  const body: ApiErrorBody = {
    error: {
      code,
      message,
      requestId: req.id,
      ...(details !== undefined ? { details } : {}),
      ...(env.NODE_ENV === 'development' && status >= 500 && err instanceof Error ? { debug: err.message } : {}),
    },
  };
  res.status(status).json(body);
};
