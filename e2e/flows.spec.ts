import { expect, GAME_ID, PLAYER_ID, test } from './mock';

test('scores: day navigation and status filters', async ({ page }) => {
  await page.goto('/scores');
  await expect(page.getByRole('region', { name: 'NBA', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(page).toHaveURL(/date=\d{4}-\d{2}-\d{2}/);
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page).not.toHaveURL(/date=/); // back to today

  await page.getByRole('radio', { name: /^Live/ }).click();
  await expect(page.getByText('No games are live right now')).toBeVisible();
  await page.getByRole('button', { name: 'Show all games' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Filter by status' }).getByRole('radio', { name: /^All/ })).toHaveAttribute('aria-checked', 'true');
});

test('follow a league: appears in favourites and survives reload', async ({ page, isMobile }) => {
  await page.goto('/leagues');
  await page.getByRole('button', { name: 'Follow EuroLeague' }).click();
  await expect(page.getByRole('button', { name: 'Unfollow EuroLeague' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/favourites');
  await expect(page.getByRole('link', { name: /EuroLeague/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: /EuroLeague/ })).toBeVisible();
  if (!isMobile) await expect(page.getByRole('complementary').getByRole('link', { name: 'EuroLeague' })).toBeVisible();
  await page.getByRole('button', { name: 'Unfollow EuroLeague' }).click();
  await expect(page.getByText("You're not following anything yet")).toBeVisible();
});

test('match centre: tabs, sortable box score, play-by-play filter', async ({ page }) => {
  await page.goto(`/games/${encodeURIComponent(GAME_ID)}`);
  await expect(page.getByRole('heading', { name: /Score by quarter/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Game leaders' })).toBeVisible();

  await page.getByRole('tab', { name: 'Box score' }).click();
  const table = page.getByRole('table', { name: /box score/i });
  await expect(table).toBeVisible();
  await table.getByTitle('Sort by Points').click();
  const pts = (await table.locator('tbody tr td:nth-child(3)').allInnerTexts()).map(Number);
  expect(pts).toEqual([...pts].sort((a, b) => b - a));

  await page.getByRole('tab', { name: 'Play-by-play' }).click();
  const all = await page.locator('ol > li').count();
  await page.getByRole('switch', { name: 'Scoring plays' }).click();
  const scoring = await page.locator('ol > li').count();
  expect(scoring).toBeGreaterThan(0);
  expect(scoring).toBeLessThan(all);

  await page.getByRole('tab', { name: 'Game info' }).click();
  await expect(page.getByText('Attendance')).toBeVisible();
});

test('tabs support arrow-key navigation', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await page.goto(`/games/${encodeURIComponent(GAME_ID)}`);
  await page.getByRole('tab', { name: 'Overview' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Box score' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Box score' })).toBeFocused();
});

test('search finds a team and opens its profile', async ({ page }) => {
  await page.goto('/search');
  await page.getByRole('searchbox').fill('knicks');
  await expect(page).toHaveURL(/q=knicks/);
  await expect(page.getByRole('heading', { name: 'Teams' })).toBeVisible();
  await page.getByRole('link', { name: /New York Knicks/ }).first().click();
  await expect(page).toHaveURL(/\/teams\//);
  await expect(page.getByRole('tab', { name: 'Roster' })).toBeVisible();
});

test('team profile: roster and standings tabs', async ({ page }) => {
  await page.goto('/teams/espn%3Anba%3A26');
  await page.getByRole('tab', { name: 'Roster' }).click();
  await expect(page.getByRole('table', { name: 'Roster' }).locator('tbody tr')).not.toHaveCount(0);
  await page.getByRole('tab', { name: 'Standings' }).click();
  await expect(page.getByText('Published by ESPN')).toBeVisible();
});

test('player profile: game log chart and table', async ({ page }) => {
  await page.goto(`/players/${encodeURIComponent(PLAYER_ID)}`);
  await page.getByRole('tab', { name: 'Game log' }).click();
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible();
  await expect(page.getByRole('table', { name: 'Game log' }).locator('tbody tr')).not.toHaveCount(0);
});

test('timezone preference changes how times are shown', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Timezone').selectOption('America/New_York');
  await page.goto('/scores');
  await expect(page.getByText('America/New_York')).toBeVisible();
});

test('account pages validate input without contacting the server', async ({ page }) => {
  let authCalls = 0;
  page.on('request', (r) => r.url().includes('/auth/v1/') && r.method() === 'POST' && authCalls++);
  await page.goto('/signup');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your email')).toBeVisible();
  await page.getByLabel('Email').fill('fan@example.com');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Use at least 8 characters')).toBeVisible();
  expect(authCalls).toBe(0);
});
