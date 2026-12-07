import { describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../src/utils/errors';
import { backoffDelay, fetchJson } from '../src/utils/http';

const noSleep = async () => {};
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

describe('backoffDelay', () => {
  it('grows exponentially and is capped', () => {
    expect(backoffDelay(0, null, () => 0)).toBe(500);
    expect(backoffDelay(2, null, () => 0)).toBe(2000);
    expect(backoffDelay(10, null, () => 0)).toBe(8000);
  });
  it('honours Retry-After seconds', () => {
    expect(backoffDelay(0, '3')).toBe(3000);
  });
});

describe('fetchJson', () => {
  it('returns parsed JSON on success', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json({ ok: 1 }));
    await expect(fetchJson('https://x.test', { provider: 'p', fetchImpl, sleep: noSleep })).resolves.toEqual({ ok: 1 });
  });

  it('retries 5xx and 429, then succeeds', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json({}, 429, { 'retry-after': '1' }))
      .mockResolvedValueOnce(json({ ok: 2 }));
    const sleep = vi.fn(noSleep);
    await expect(fetchJson('https://x.test', { provider: 'p', fetchImpl, sleep, retries: 2 })).resolves.toEqual({ ok: 2 });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenLastCalledWith(1000);
  });

  it('does not retry 404', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json({}, 404));
    await expect(fetchJson('https://x.test', { provider: 'p', fetchImpl, sleep: noSleep })).rejects.toMatchObject({ status: 404 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('retries network errors and gives up with an UpstreamError', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    await expect(fetchJson('https://x.test', { provider: 'p', fetchImpl, sleep: noSleep, retries: 2 })).rejects.toBeInstanceOf(UpstreamError);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('rejects non-JSON 200 responses (e.g. Cloudflare throttle pages)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('error code: 1015', { status: 200 }));
    await expect(fetchJson('https://x.test', { provider: 'p', fetchImpl, sleep: noSleep })).rejects.toThrow(/invalid JSON/);
  });
});
