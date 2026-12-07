import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiGet, ApiError } from '../src/services/api';
import { useConnectivity } from '../src/stores/connectivityStore';

const body = { data: [], meta: { generatedAt: '', sources: [], partial: false, attributions: [] } };

afterEach(() => {
  vi.unstubAllGlobals();
  useConnectivity.setState({ servingSavedData: false });
});

describe('saved-data detection', () => {
  it('flags responses the service worker served from its offline cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200, headers: { 'X-CourtSide-Offline': '1' } })));
    await apiGet('/games');
    expect(useConnectivity.getState().servingSavedData).toBe(true);
  });

  it('clears the flag on the next fresh network response', async () => {
    useConnectivity.setState({ servingSavedData: true });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 })));
    await apiGet('/games');
    expect(useConnectivity.getState().servingSavedData).toBe(false);
  });

  it('offline with nothing saved: a clear message, not a generic failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    vi.stubGlobal('navigator', { onLine: false });
    await expect(apiGet('/games')).rejects.toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringMatching(/offline/) });
    await expect(apiGet('/games')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('slow-server notice', () => {
  it('flags "waking" after 5 s and clears when the response arrives', async () => {
    vi.useFakeTimers();
    let resolve!: (r: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => (resolve = r))));
    const p = apiGet('/games');
    await vi.advanceTimersByTimeAsync(5001);
    expect(useConnectivity.getState().waking).toBe(true);
    resolve(new Response(JSON.stringify(body), { status: 200 }));
    await p;
    expect(useConnectivity.getState().waking).toBe(false);
    vi.useRealTimers();
  });
});
