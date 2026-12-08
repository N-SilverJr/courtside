import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the PRODUCTION client build (vite preview) with
 * the API mocked from recorded fixtures (e2e/fixtures), so runs are
 * deterministic and never depend on live providers.
 * Locally the installed Microsoft Edge is used (no browser download);
 * CI installs Playwright's Chromium.
 */
const PORT = 4174;
const channel = process.env.CI ? undefined : 'msedge';

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-US',
    timezoneId: 'Africa/Johannesburg',
    serviceWorkers: 'block', // so page.route() sees every API call (pwa.spec re-enables)
    trace: 'retain-on-failure',
    channel,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel }, testIgnore: /a11y|pwa/ },
  ],
  webServer: {
    command: `npm run build -w client && npm run preview -w client -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Same build everywhere (CI has no .env): accounts enabled, pointing at a
    // fake project. Process env beats .env files in Vite; mocks block *.supabase.co.
    env: { VITE_SUPABASE_URL: 'https://e2e-test.supabase.co', VITE_SUPABASE_ANON_KEY: 'e2e-anon-key' },
  },
});
