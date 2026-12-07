import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from '../src/utils/cache';

function clock(start = 0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('TtlCache', () => {
  it('serves fresh values without calling the loader again', async () => {
    const c = clock();
    const cache = new TtlCache(10, c.now);
    const loader = vi.fn().mockResolvedValue('a');
    await cache.getOrLoad('k', loader, { ttlMs: 1000 });
    const r = await cache.getOrLoad('k', loader, { ttlMs: 1000 });
    expect(r).toMatchObject({ value: 'a', stale: false });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('reloads after the TTL expires', async () => {
    const c = clock();
    const cache = new TtlCache(10, c.now);
    const loader = vi.fn().mockResolvedValueOnce('a').mockResolvedValueOnce('b');
    await cache.getOrLoad('k', loader, { ttlMs: 1000 });
    c.advance(1001);
    const r = await cache.getOrLoad('k', loader, { ttlMs: 1000 });
    expect(r.value).toBe('b');
  });

  it('de-duplicates concurrent loads', async () => {
    const cache = new TtlCache();
    let resolve!: (v: string) => void;
    const loader = vi.fn(() => new Promise<string>((r) => (resolve = r)));
    const p1 = cache.getOrLoad('k', loader, { ttlMs: 1000 });
    const p2 = cache.getOrLoad('k', loader, { ttlMs: 1000 });
    resolve('x');
    expect((await p1).value).toBe('x');
    expect((await p2).value).toBe('x');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('serves stale data flagged as stale when a refresh fails within the stale window', async () => {
    const c = clock();
    const cache = new TtlCache(10, c.now);
    await cache.getOrLoad('k', async () => 'good', { ttlMs: 1000, staleMs: 5000 });
    c.advance(2000);
    const r = await cache.getOrLoad('k', async () => { throw new Error('down'); }, { ttlMs: 1000, staleMs: 5000 });
    expect(r).toMatchObject({ value: 'good', stale: true, fetchedAt: 0 });
  });

  it('throws when a refresh fails beyond the stale window', async () => {
    const c = clock();
    const cache = new TtlCache(10, c.now);
    await cache.getOrLoad('k', async () => 'good', { ttlMs: 1000, staleMs: 1000 });
    c.advance(2001);
    await expect(
      cache.getOrLoad('k', async () => { throw new Error('down'); }, { ttlMs: 1000, staleMs: 1000 }),
    ).rejects.toThrow('down');
  });

  it('supports value-dependent TTLs (e.g. shorter when a game is live)', async () => {
    const c = clock();
    const cache = new TtlCache(10, c.now);
    const loader = vi.fn().mockResolvedValue({ live: true });
    const ttl = (v: { live: boolean }) => ({ ttlMs: v.live ? 20_000 : 300_000 });
    await cache.getOrLoad('k', loader, ttl);
    c.advance(21_000);
    await cache.getOrLoad('k', loader, ttl);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('evicts least-recently-used entries beyond capacity', () => {
    const cache = new TtlCache(2);
    cache.set('a', 1, { ttlMs: 1000 });
    cache.set('b', 2, { ttlMs: 1000 });
    cache.peek('a');
    cache.set('c', 3, { ttlMs: 1000 });
    expect(cache.size).toBe(2);
    expect(cache.peek('a')).toBeUndefined();
  });
});
