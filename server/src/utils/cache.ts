/**
 * In-memory TTL cache with:
 *  - in-flight de-duplication (concurrent misses share one provider call)
 *  - stale-on-error (serve last good value, flagged stale, if refresh fails)
 *  - LRU eviction by entry count
 */

interface Entry<T> {
  value: T;
  fetchedAt: number;
  freshUntil: number;
  staleUntil: number;
}

export interface CacheResult<T> {
  value: T;
  fetchedAt: number;
  stale: boolean;
}

export interface CacheOptions {
  /** How long the value is considered fresh. */
  ttlMs: number;
  /** Extra time after expiry during which the value may be served if a refresh fails. */
  staleMs?: number;
}

export class TtlCache {
  private store = new Map<string, Entry<unknown>>();
  private inflight = new Map<string, Promise<CacheResult<unknown>>>();

  constructor(
    private readonly maxEntries = 1000,
    private readonly now: () => number = Date.now,
  ) {}

  get size(): number {
    return this.store.size;
  }

  peek<T>(key: string): CacheResult<T> | undefined {
    const e = this.store.get(key) as Entry<T> | undefined;
    if (!e) return undefined;
    return { value: e.value, fetchedAt: e.fetchedAt, stale: this.now() > e.freshUntil };
  }

  set<T>(key: string, value: T, { ttlMs, staleMs = 0 }: CacheOptions): void {
    const t = this.now();
    this.store.delete(key); // re-insert to mark most-recently-used
    this.store.set(key, { value, fetchedAt: t, freshUntil: t + ttlMs, staleUntil: t + ttlMs + staleMs });
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }

  async getOrLoad<T>(
    key: string,
    loader: () => Promise<T>,
    options: CacheOptions | ((value: T) => CacheOptions),
  ): Promise<CacheResult<T>> {
    const existing = this.store.get(key) as Entry<T> | undefined;
    const t = this.now();
    if (existing && t <= existing.freshUntil) {
      this.store.delete(key);
      this.store.set(key, existing);
      return { value: existing.value, fetchedAt: existing.fetchedAt, stale: false };
    }

    const pending = this.inflight.get(key) as Promise<CacheResult<T>> | undefined;
    if (pending) return pending;

    const p = (async (): Promise<CacheResult<T>> => {
      try {
        const value = await loader();
        const opts = typeof options === 'function' ? options(value) : options;
        this.set(key, value, opts);
        return { value, fetchedAt: this.now(), stale: false };
      } catch (err) {
        if (existing && this.now() <= existing.staleUntil) {
          return { value: existing.value, fetchedAt: existing.fetchedAt, stale: true };
        }
        throw err;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, p as Promise<CacheResult<unknown>>);
    return p;
  }
}

/** Shared process-wide cache for provider responses. */
export const providerCache = new TtlCache(2000);

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
