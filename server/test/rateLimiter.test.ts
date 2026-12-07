import { describe, expect, it } from 'vitest';
import { RateLimitedError } from '../src/utils/errors';
import { RateLimiter } from '../src/utils/rateLimiter';

function fakeTime() {
  let t = 0;
  const sleeps: number[] = [];
  return {
    now: () => t,
    sleep: async (ms: number) => { sleeps.push(ms); t += ms; },
    advance: (ms: number) => (t += ms),
    sleeps,
  };
}

describe('RateLimiter', () => {
  it('allows a burst up to capacity without waiting', async () => {
    const f = fakeTime();
    const l = new RateLimiter('t', { capacity: 3, perMinute: 60 }, f.now, f.sleep);
    await l.acquire(); await l.acquire(); await l.acquire();
    expect(f.sleeps).toEqual([]);
  });

  it('waits for a token once the bucket is empty', async () => {
    const f = fakeTime();
    const l = new RateLimiter('t', { capacity: 1, perMinute: 60 }, f.now, f.sleep);
    await l.acquire();
    await l.acquire();
    expect(f.sleeps).toEqual([1000]);
  });

  it('fails fast when the wait would exceed maxWaitMs', async () => {
    const f = fakeTime();
    const l = new RateLimiter('t', { capacity: 1, perMinute: 5, maxWaitMs: 5000 }, f.now, f.sleep);
    await l.acquire();
    await expect(l.acquire()).rejects.toBeInstanceOf(RateLimitedError);
  });

  it('refills tokens over time', async () => {
    const f = fakeTime();
    const l = new RateLimiter('t', { capacity: 2, perMinute: 60 }, f.now, f.sleep);
    await l.acquire(); await l.acquire();
    f.advance(2000);
    expect(l.estimateWait()).toBe(0);
  });
});
