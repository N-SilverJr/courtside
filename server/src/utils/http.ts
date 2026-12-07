import { env } from '../config/env';
import { UpstreamError } from './errors';
import type { RateLimiter } from './rateLimiter';

export interface RequestOptions {
  /** Provider name, used in errors and logs. */
  provider: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Number of retries after the first attempt. */
  retries?: number;
  limiter?: RateLimiter;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

const BASE_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 8_000;

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function backoffDelay(attempt: number, retryAfterHeader: string | null, random = Math.random): number {
  if (retryAfterHeader) {
    const secs = Number(retryAfterHeader);
    if (Number.isFinite(secs) && secs >= 0) return Math.min(secs * 1000, MAX_BACKOFF_MS);
    const date = Date.parse(retryAfterHeader);
    if (!Number.isNaN(date)) return Math.min(Math.max(date - Date.now(), 0), MAX_BACKOFF_MS);
  }
  const exp = BASE_BACKOFF_MS * 2 ** attempt;
  const jitter = random() * BASE_BACKOFF_MS;
  return Math.min(exp + jitter, MAX_BACKOFF_MS);
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * fetch with timeout, rate limiting, and exponential-backoff retries.
 * Retries: network errors, timeouts, 408/429/5xx. Never retries other 4xx.
 */
export async function request(url: string, opts: RequestOptions): Promise<Response> {
  const {
    provider,
    timeoutMs = 8_000,
    retries = 2,
    limiter,
    fetchImpl = fetch,
    sleep = defaultSleep,
  } = opts;
  const headers = { 'User-Agent': env.HTTP_USER_AGENT, Accept: 'application/json', ...opts.headers };

  let lastError: UpstreamError | undefined;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (limiter) await limiter.acquire(); // throws RateLimitedError (not retried)
    let res: Response;
    try {
      res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      lastError = new UpstreamError(provider, isTimeout ? `timeout after ${timeoutMs}ms` : `network error: ${(err as Error).message}`, null, true);
      if (attempt < retries) await sleep(backoffDelay(attempt, null));
      continue;
    }

    if (res.ok) return res;

    const retryable = isRetryableStatus(res.status);
    lastError = new UpstreamError(provider, `HTTP ${res.status}`, res.status, retryable);
    // Drain body so the connection can be reused.
    await res.body?.cancel().catch(() => undefined);
    if (!retryable || attempt >= retries) break;
    await sleep(backoffDelay(attempt, res.headers.get('retry-after')));
  }
  throw lastError ?? new UpstreamError(provider, 'request failed');
}

export async function fetchJson<T = unknown>(url: string, opts: RequestOptions): Promise<T> {
  const res = await request(url, opts);
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    // Some providers (e.g. Cloudflare-fronted) return HTML/plain text with 200 on throttling.
    throw new UpstreamError(opts.provider, `invalid JSON response: ${text.slice(0, 80)}`, res.status, false);
  }
}

export async function fetchText(url: string, opts: RequestOptions): Promise<string> {
  const res = await request(url, {
    ...opts,
    headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*', ...opts.headers },
  });
  return res.text();
}
