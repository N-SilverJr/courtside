/** An error that is safe to show to API clients. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

/** A provider returned an error or could not be reached. */
export class UpstreamError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
    public readonly status: number | null = null,
    public readonly retryable = false,
  ) {
    super(`[${provider}] ${message}`);
    this.name = 'UpstreamError';
  }
}

/** Our own client-side limiter refused the call (to protect provider quotas). */
export class RateLimitedError extends UpstreamError {
  constructor(provider: string, waitMs: number) {
    super(provider, `local rate limit: would wait ${waitMs}ms`, 429, false);
    this.name = 'RateLimitedError';
  }
}
