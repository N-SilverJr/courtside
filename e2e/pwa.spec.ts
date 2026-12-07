import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('installable: manifest is linked and valid', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const m = await (await request.get(href!)).json();
  expect(m).toMatchObject({ short_name: 'CourtSide', display: 'standalone', start_url: '/' });
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  for (const i of m.icons) expect((await request.get(i.src)).ok()).toBe(true);
});

test('service worker installs and precaches the app shell', async ({ page }) => {
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], meta: { generatedAt: '', sources: [], partial: false, attributions: [] } }) }));
  await page.goto('/');
  const read = () =>
    page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const keys = await caches.keys();
      const pre = keys.find((k) => k.includes('precache'));
      return { active: reg.active?.state, precached: pre ? (await (await caches.open(pre)).keys()).length : 0 };
    });
  await expect.poll(async () => (await read()).active, { timeout: 15_000 }).toBe('activated');
  expect((await read()).precached).toBeGreaterThan(20);
});
