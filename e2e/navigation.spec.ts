import { expect, noHorizontalOverflow, test } from './mock';

const ROUTES: Array<[string, RegExp]> = [
  ['/', /^Home$/],
  ['/scores', /Scores & fixtures/i],
  ['/leagues', /^Leagues$/i],
  ['/leagues/nba', /^NBA$/],
  ['/news', /^News$/i],
  ['/favourites', /^Favourites$/i],
  ['/search', /^Search$/i],
  ['/settings', /^Settings$/i],
  ['/settings/sources', /Data sources/i],
  ['/login', /Sign in/i],
  ['/signup', /Create account/i],
];

for (const [path, heading] of ROUTES) {
  test(`${path} renders without errors or overflow`, async ({ page, errors }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeAttached();
    await page.waitForLoadState('networkidle');
    await noHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}

test('unknown routes show the 404 page', async ({ page }) => {
  await page.goto('/this/does/not/exist');
  await expect(page.getByText('Page not found')).toBeVisible();
  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('primary navigation reaches every section', async ({ page, isMobile }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Primary' }).filter({ visible: true }).first();
  for (const [label, url] of [['Scores', /\/scores$/], ['Leagues', /\/leagues$/], ['News', /\/news$/], ['Favourites', /\/favourites$/], ['Home', /\/$/]] as const) {
    await nav.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(url);
  }
  if (!isMobile) {
    await nav.getByRole('link', { name: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
  }
});

test('"/" keyboard shortcut opens search', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard shortcut is a desktop feature');
  await page.goto('/scores');
  await page.locator('body').press('/');
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole('searchbox')).toBeFocused();
});
