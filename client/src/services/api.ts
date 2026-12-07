import type { ApiErrorBody, ApiSuccess } from '@courtside/shared';
import { accessToken } from '@/stores/authStore';
import { useConnectivity } from '@/stores/connectivityStore';

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Typed GET against the CourtSide API. Provider keys never reach the browser. */
const SLOW_MS = 5000;
let pending = 0;
let slowTimer: ReturnType<typeof setTimeout> | null = null;

/** Track in-flight requests; flag "waking" if any takes longer than SLOW_MS. */
function track<T>(p: Promise<T>): Promise<T> {
  pending++;
  slowTimer ??= setTimeout(() => useConnectivity.getState().setWaking(true), SLOW_MS);
  return p.finally(() => {
    pending--;
    if (pending === 0) {
      if (slowTimer) clearTimeout(slowTimer);
      slowTimer = null;
      useConnectivity.getState().setWaking(false);
    }
  });
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<ApiSuccess<T>> {
  let res: Response;
  try {
    const token = path.startsWith('/user/') ? accessToken() : null;
    res = await track(fetch(`${BASE}/api${path}`, { signal, headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } }));
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    throw new ApiError(0, 'NETWORK_ERROR', offline ? "You're offline, and this page hasn't been saved on this device yet." : 'Could not reach the CourtSide server.');
  }
  // The service worker tags responses it served from the offline cache.
  useConnectivity.getState().setServingSavedData(res.headers.get('X-CourtSide-Offline') === '1');
  const body = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiErrorBody | null;
  if (!res.ok || !body || 'error' in body) {
    const e = body && 'error' in body ? body.error : null;
    throw new ApiError(res.status, e?.code ?? 'UNKNOWN', e?.message ?? `Request failed (${res.status})`);
  }
  return body;
}

/** Authenticated write (POST/PUT/DELETE) to a /user endpoint. */
export async function apiSend<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<ApiSuccess<T>> {
  const token = accessToken();
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the CourtSide server.');
  }
  const json = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiErrorBody | null;
  if (!res.ok || !json || 'error' in json) {
    const e = json && 'error' in json ? json.error : null;
    throw new ApiError(res.status, e?.code ?? 'UNKNOWN', e?.message ?? `Request failed (${res.status})`);
  }
  return json;
}
