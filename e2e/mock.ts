import { test as base, expect, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* Recorded CourtSide API responses (see docs/TESTING.md). */
// Playwright runs from the repo root.
const fx = (name: string) => JSON.parse(readFileSync(join(process.cwd(), 'e2e', 'fixtures', `${name}.json`), 'utf8'));
const F = {
  leagues: fx('leagues'),
  leagueNba: fx('league-nba'),
  standings: fx('standings-nba'),
  gamesToday: fx('games-today'),
  gamesLive: fx('games-live'),
  gameDetail: fx('game-detail'),
  news: fx('news'),
  team: fx('team'),
  teamRoster: fx('team-roster'),
  teamGames: fx('team-games'),
  player: fx('player'),
  playerLog: fx('player-gamelog'),
  search: fx('search-knicks'),
  providers: fx('providers'),
};

export const GAME_ID = F.gameDetail.data.game.id as string;
export const TEAM_ID = F.team.data.team.id as string;
export const PLAYER_ID = F.player.data.player.id as string;

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const notFound = (route: Route, code = 'NOT_FOUND', message = 'Not found') => json(route, { error: { code, message } }, 404);

async function handle(route: Route) {
  const url = new URL(route.request().url());
  const p = decodeURIComponent(url.pathname);
  const seg = p.split('/').filter(Boolean); // ['api', ...]

  if (p.startsWith('/api/user/')) return json(route, { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } }, 401);
  if (p === '/api/leagues') return json(route, F.leagues);
  if (seg[1] === 'leagues' && seg.length === 3) {
    const c = F.leagues.data.find((x: { id: string }) => x.id === seg[2]);
    return c ? json(route, { ...F.leagueNba, data: c }) : notFound(route, 'NOT_FOUND', `Competition "${seg[2]}" is not available`);
  }
  if (seg[1] === 'leagues' && seg[3] === 'standings') {
    return seg[2] === 'nba' ? json(route, F.standings) : notFound(route, 'STANDINGS_UNAVAILABLE', 'Standings are not available for this competition from free data sources.');
  }
  if (seg[1] === 'leagues' && seg[3] === 'games') {
    return json(route, { ...F.gamesToday, data: F.gamesToday.data.filter((g: { competition: { id: string } }) => g.competition.id === seg[2]) });
  }
  if (p === '/api/games/live') return json(route, F.gamesLive);
  if (p === '/api/games') return json(route, F.gamesToday);
  if (seg[1] === 'games' && seg.length === 3) return seg[2] === GAME_ID ? json(route, F.gameDetail) : notFound(route, 'NOT_FOUND', 'Game not found');
  if (p === '/api/news') return json(route, F.news);
  if (seg[1] === 'teams') return json(route, seg[3] === 'roster' ? F.teamRoster : seg[3] === 'games' ? F.teamGames : F.team);
  if (seg[1] === 'players') return json(route, seg[3] === 'gamelog' ? F.playerLog : F.player);
  if (p === '/api/search') return json(route, F.search);
  if (p === '/api/providers') return json(route, F.providers);
  return notFound(route);
}

/** Page with the API mocked and console/page errors collected. */
export const test = base.extend<{ errors: string[] }>({
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      // Expected: 4xx from deliberately-missing mocked resources are not app errors.
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`);
    });
    await use(errors);
  },
  page: async ({ page }, use) => {
    // Hermetic: no real third-party traffic (logos, news images, CDNs).
    const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
    await page.route(/^https?:\/\/(?!localhost)/, (r) =>
      r.request().resourceType() === 'image' ? r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }) : r.abort(),
    );
    await page.route('**/api/**', handle);
    // Never touch the real Supabase project from tests.
    await page.route('**/*.supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await use(page);
  },
});

export { expect };

export async function noHorizontalOverflow(page: Page) {
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scroll, 'page should not scroll horizontally').toBeLessThanOrEqual(inner);
}
