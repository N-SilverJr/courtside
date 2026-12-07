import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/sports/sportsDbService', () => ({ getLeagueBadge: async () => null }));

import { createApp } from '../src/app';
import { setTokenVerifier } from '../src/config/supabase';
import { providerFor } from '../src/repositories/userRepository';

const GOOD = 'aaa.bbb.ccc';
let server: Server;
let base: string;
const json = async (r: Response): Promise<any> => r.json();
const call = (path: string, init: RequestInit = {}, token: string | null = GOOD) =>
  fetch(`${base}/api${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers } });

beforeAll(async () => {
  // Only GOOD is a valid session; no network calls to Supabase.
  setTokenVerifier(async (t) => (t === GOOD ? ({ id: '00000000-0000-0000-0000-000000000001', email: 'fan@example.com' } as never) : null));
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe('auth middleware', () => {
  it('401 without a token', async () => {
    const r = await call('/user/favorites', {}, null);
    expect(r.status).toBe(401);
    expect((await json(r)).error.code).toBe('UNAUTHENTICATED');
  });
  it('401 for malformed and invalid tokens', async () => {
    expect((await call('/user/favorites', {}, 'not-a-jwt')).status).toBe(401);
    const r = await call('/user/favorites', {}, 'xxx.yyy.zzz');
    expect(r.status).toBe(401);
    expect((await json(r)).error.message).toMatch(/expired/);
  });
  it('accepts a valid session (me)', async () => {
    const r = await call('/user/me');
    expect(r.status).toBe(200);
    expect((await json(r)).data.email).toBe('fan@example.com');
  });
});

describe('input validation (rejected before touching the database)', () => {
  it('favourite ids must match their kind', async () => {
    for (const body of [
      { kind: 'league', id: 'NBA;DROP', name: 'x' },
      { kind: 'team', id: 'nba', name: 'x' },
      { kind: 'player', id: 'espn:nba:1', name: '' },
      { kind: 'team', id: 'espn:nba:26', name: 'Jazz', imageUrl: 'http://insecure.example/x.png' },
      { kind: 'coach', id: 'espn:nba:1', name: 'x' },
    ]) {
      const r = await call('/user/favorites', { method: 'POST', body: JSON.stringify(body) });
      expect(r.status, JSON.stringify(body)).toBe(400);
    }
  });
  it('sync accepts at most 300 items', async () => {
    const items = Array.from({ length: 301 }, (_, i) => ({ kind: 'team', id: `espn:nba:${i}`, name: 'T' }));
    expect((await call('/user/favorites/sync', { method: 'POST', body: JSON.stringify({ items }) })).status).toBe(400);
  });
  it('preferences: valid timezone, known keys only', async () => {
    expect((await call('/user/preferences', { method: 'PUT', body: JSON.stringify({ timezone: 'Mars/Base' }) })).status).toBe(400);
    expect((await call('/user/preferences', { method: 'PUT', body: JSON.stringify({ isAdmin: true }) })).status).toBe(400);
  });
  it('notifications: booleans for known types only', async () => {
    expect((await call('/user/notifications', { method: 'PUT', body: JSON.stringify({ halftime: 'yes' }) })).status).toBe(400);
    expect((await call('/user/notifications', { method: 'PUT', body: JSON.stringify({ spam: true }) })).status).toBe(400);
  });
});

describe('providerFor', () => {
  it('derives the provider from the id', () => {
    expect(providerFor('team', 'espn:nba:26')).toBe('espn');
    expect(providerFor('player', 'euroleague:person:P009048')).toBe('euroleague');
    expect(providerFor('league', 'euroleague')).toBe('euroleague');
    expect(() => providerFor('league', 'made-up')).toThrow();
    expect(() => providerFor('team', 'rss:x:1')).toThrow();
  });
});
