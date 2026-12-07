import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Keep API tests offline: logo lookups go to TheSportsDB.
vi.mock('../src/services/sports/sportsDbService', () => ({ getLeagueBadge: async () => null }));
import { createApp } from '../src/app';

let server: Server;
let base: string;
const json = async (res: Response): Promise<any> => res.json();

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe('API foundation', () => {
  it('GET /api/health returns the success envelope', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.data.status).toBe('ok');
    expect(body.meta).toMatchObject({ partial: false, sources: [], attributions: [] });
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('GET /api/leagues lists only enabled competitions in priority order', async () => {
    const body = await json(await fetch(`${base}/api/leagues`));
    const ids = body.data.map((c: { id: string }) => c.id);
    expect(ids[0]).toBe('nba');
    expect(ids).toContain('euroleague');
    const other = body.data.find((c: { id: string }) => c.id === 'other');
    expect(other.capabilities.boxScore).toBe(false);
  });

  it('GET /api/leagues/:id 404s for unknown and 400s for invalid ids', async () => {
    expect((await fetch(`${base}/api/leagues/nope`)).status).toBe(404);
    const bad = await fetch(`${base}/api/leagues/${encodeURIComponent('NBA;drop')}`);
    expect(bad.status).toBe(400);
    expect((await json(bad)).error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/providers without probe does not call providers', async () => {
    const body = await json(await fetch(`${base}/api/providers`));
    expect(body.data).toHaveLength(6);
    expect(body.data.every((p: { probe: unknown }) => p.probe === null)).toBe(true);
  });

  it('unknown routes return a JSON 404', async () => {
    const res = await fetch(`${base}/api/does-not-exist`);
    expect(res.status).toBe(404);
    expect((await json(res)).error.code).toBe('NOT_FOUND');
  });

  it('sets security headers and does not reflect disallowed origins', async () => {
    const res = await fetch(`${base}/api/health`, { headers: { Origin: 'https://evil.example' } });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('validates games query parameters', async () => {
    for (const q of ['date=2026-13-01', 'date=yesterday', 'tz=Mars/Base', 'league=NBA;DROP']) {
      const res = await fetch(`${base}/api/games?${q}`);
      expect(res.status).toBe(400);
      expect((await json(res)).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects malformed game ids and 404s unknown ones', async () => {
    expect((await fetch(`${base}/api/games/${encodeURIComponent('not an id')}`)).status).toBe(400);
    expect((await fetch(`${base}/api/games/espn:nope:123`)).status).toBe(404);
  });

  it('explains when standings are not available for a competition', async () => {
    const res = await fetch(`${base}/api/leagues/other/standings`);
    expect(res.status).toBe(404);
    expect((await json(res)).error.code).toBe('STANDINGS_UNAVAILABLE');
  });

  it('validates league schedule ranges', async () => {
    expect((await fetch(`${base}/api/leagues/nba/games?from=2026-12-01`)).status).toBe(400);
    expect((await fetch(`${base}/api/leagues/nba/games?from=2026-12-10&to=2026-12-01`)).status).toBe(400);
    expect((await fetch(`${base}/api/leagues/nba/games?from=2026-12-01&to=2026-12-31`)).status).toBe(400);
    expect((await fetch(`${base}/api/leagues/not-real/games?date=2026-12-01`)).status).toBe(404);
  });

  it('profiles: SportScore teams explain they are unavailable; bad ids are rejected', async () => {
    const r = await fetch(`${base}/api/teams/sportscore:team:shanxi`);
    expect(r.status).toBe(404);
    expect((await json(r)).error.code).toBe('PROFILE_UNAVAILABLE');
    expect((await fetch(`${base}/api/players/${encodeURIComponent('bad id')}`)).status).toBe(400);
    expect((await fetch(`${base}/api/players/espn:nba:abc`)).status).toBe(404);
  });

  it('search requires 2–60 characters', async () => {
    expect((await fetch(`${base}/api/search?q=a`)).status).toBe(400);
    expect((await fetch(`${base}/api/search?q=${'x'.repeat(61)}`)).status).toBe(400);
  });
});
