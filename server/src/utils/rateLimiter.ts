import { RateLimitedError } from './errors';

export interface RateLimiterOptions {
  /** Max tokens (burst size). */
  capacity: number;
  /** Tokens added per minute (sustained rate). */
  perMinute: number;
  /** Fail fast instead of queueing longer than this. */
  maxWaitMs?: number;
}

/**
 * Token-bucket limiter used to stay under each provider's quota.
 * Callers `await acquire()` before each request. If the wait would exceed
 * `maxWaitMs`, it throws RateLimitedError so the cache can serve stale data.
 */
export class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  /** Time at which the most recently reserved token becomes available. */
  private queueTail = 0;

  constructor(
    public readonly name: string,
    private readonly opts: RateLimiterOptions,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = (ms) =>
      new Promise((r) => setTimeout(r, ms)),
  ) {
    this.tokens = opts.capacity;
    this.lastRefill = now();
  }

  private refill(): void {
    const t = this.now();
    const elapsed = t - this.lastRefill;
    if (elapsed <= 0) return;
    this.tokens = Math.min(this.opts.capacity, this.tokens + (elapsed * this.opts.perMinute) / 60_000);
    this.lastRefill = t;
  }

  /** Milliseconds a caller would wait right now. */
  estimateWait(): number {
    this.refill();
    if (this.tokens >= 1) return 0;
    const msPerToken = 60_000 / this.opts.perMinute;
    const base = Math.ceil((1 - this.tokens) * msPerToken);
    return Math.max(base, this.queueTail - this.now());
  }

  async acquire(): Promise<void> {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return;
    }
    const msPerToken = 60_000 / this.opts.perMinute;
    const t = this.now();
    const readyAt = Math.max(t + Math.ceil((1 - this.tokens) * msPerToken), this.queueTail + msPerToken);
    const wait = readyAt - t;
    if (wait > (this.opts.maxWaitMs ?? 5_000)) {
      throw new RateLimitedError(this.name, wait);
    }
    this.queueTail = readyAt;
    // Reserve the future token now so concurrent callers queue behind us.
    this.tokens -= 1;
    await this.sleep(wait);
  }
}
