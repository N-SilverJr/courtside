# Testing CourtSide

| Layer | Tool | Command | What it covers |
|---|---|---|---|
| Server unit and contract | Vitest | `npm test -w server` | Cache, retries, rate limiter, timezone windows, every provider normalizer against **recorded real payloads** (`server/test/fixtures`), API validation, auth middleware (stubbed verifier, no real Supabase) |
| Client unit | Vitest | `npm test -w client` | "Never stale as live", status text, formatting, alert rules, favourites sync and rollback, offline/saved-data detection, slow-server notice |
| End-to-end + accessibility + PWA | Playwright + axe-core | `npm run test:e2e` | Production build (`vite preview`, same security headers as production) with the API mocked from `e2e/fixtures`; every route at desktop (1280 px) and phone (Pixel 7) sizes; flows (scores, follow, match centre, search, team, player, settings, sign-up validation); WCAG 2.1 AA scan of 11 pages; manifest and service worker |

`npm test` runs both unit suites. CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs typecheck, unit
tests, builds and the Playwright suite on every push and pull request.

## Notes

- **Browsers**: locally Playwright uses the installed **Microsoft Edge** (`channel: 'msedge'`), so no browser download is
  needed. CI installs Playwright's Chromium.
- **Hermetic E2E**: third-party requests are blocked (images become a 1×1 pixel) and Supabase is never contacted.
- **Refreshing E2E fixtures**: with the API running (`npm run dev -w server`), re-record the JSON files in
  `e2e/fixtures/` from the matching `/api/...` endpoints (see the list in `e2e/mock.ts`).
- **Accessibility**: the suite fails on any serious or critical axe violation. Colour tokens were adjusted to meet
  4.5:1 on every surface (`court-faint` #8090A5, `court-live` #F87171).
- **Not automated**: real sign-up with email confirmation (tested manually against the live Supabase project), and
  installing on physical phones (needs the HTTPS deployment).
