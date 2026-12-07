# CourtSide — Requirements Checklist

Legend: ✅ done and verified · 🟡 partial · ⬜ not started · ⛔ not feasible for free (an unavailable state is shown instead)

## Phase 1 — Research & architecture ✅

- ✅ Evaluated SportScore, BALLDONTLIE, TheSportsDB and FIBA, plus ESPN, the EuroLeague API and RSS feeds, with live requests ([DATA_SOURCES.md](DATA_SOURCES.md))
- ✅ Free-tier restrictions documented, with measured result caps
- ✅ Architecture designed ([ARCHITECTURE.md](ARCHITECTURE.md))
- ✅ Monorepo structure: `shared/`, `server/`, `client/`, `database/`, `docs/`
- ✅ Normalized data models (`shared/src/models.ts`) and global ID scheme
- ✅ Competition registry with per-feature capability flags
- ✅ Reliability layer: TTL cache (stale-on-error, in-flight de-dupe, LRU), token-bucket limiters, fetch with timeout, retries and backoff
- ✅ Express foundation: helmet, CORS allow-list, rate limiting, Zod validation, central error handler, request IDs
- ✅ Endpoints: `GET /api/health`, `/api/providers[?probe=true]`, `/api/leagues`, `/api/leagues/:id`
- ✅ Client foundation: Vite + React 19 + TS + Tailwind v4 + Router + TanStack Query, with the Data Sources page wired to the live API
- ✅ Supabase schema with RLS (`database/migrations/001_initial_schema.sql`). Written but **not yet applied** to a Supabase project
- ✅ `.env.example` and documented credentials
- ✅ 26 server unit/API tests passing; typecheck and production builds pass

## Phase 2 — UI foundation ✅

- ✅ Design system: tokens (colour, type, radii, motion), self-hosted Inter + Barlow Condensed ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))
- ✅ Components: Button/IconButton/ButtonLink, Badge, StatusBadge + LiveDot, Section/PageHeader, Tabs (WAI-ARIA keyboard), SegmentedControl, sortable DataTable, Modal (native dialog), TextInput/SearchInput/Select/Field/Switch, Skeleton, Empty/Error/Pending states, EntityLogo with monogram fallback, FollowButton, Freshness
- ✅ Game components: GameCard (featured) and GameRow (score list), with live / break / stale / final / scheduled / postponed treatments
- ✅ "Never fake live" enforced in `displayState()`: stale-flagged or >3 min old in-progress data loses the live treatment (unit-tested)
- ✅ Navigation: mobile bottom bar, tablet icon rail, desktop sidebar with a Following list, sticky top bar (date, search, notifications, profile), skip link, `/` shortcut to search
- ✅ Routes, all code-split: Home, Scores, Leagues, League detail, News, Favourites, Search, Match/Team/Player (ID-validated), Settings, Data sources, 404; `/dev/design` in development only
- ✅ Working now (real data or real state): competition list and detail with capability-gated tabs, follow/unfollow (localStorage), timezone preference, date navigation (URL-based), competition search with recent searches, clear local data, provider status
- ✅ Attribution footer driven by the `meta.attributions` of data on screen (SportScore link appears automatically)
- ✅ Storage falls back to memory when localStorage is blocked
- ✅ Verified in the browser at 375 / 768 / 1440 px: no horizontal overflow, keyboard tabs, modal, follow, timezone, search
- ✅ 20 client tests + 26 server tests passing; typecheck and production build pass
- 🟡 Sections waiting on data show an explicit "not connected yet" state (Live, Today's games, Standings, Trending players, News, match/team/player detail). These are replaced in Phases 3–5
- 🟡 Status and competition filters on Scores/Home are deferred to Phase 4, since filters with nothing to filter would be non-functional
- ⬜ Light theme (dark only for now; the `theme` column exists in `user_preferences`)

## Phase 3 — Data integration ✅

- ✅ Adapters in `server/src/services/sports/`: `espnService`, `euroleagueService`, `sportScoreService`, `sportsDbService`, `ballDontLieService`, plus `services/newsService`
- ✅ `sportsDataService` routes each competition to its provider, merges results with `Promise.allSettled`, and reports `partial` plus human-readable `warnings` when a provider fails
- ✅ Everything normalized to `@courtside/shared` models; missing values are `null` or an `Availability` with a reason, never 0
- ✅ Caching per data type: live 20 s, about-to-start 60 s, finished days 6 h, finished box scores 12 h, standings 15–30 min, logos 7 days, news 10 min. Stale-on-error with a `stale` flag; live data never served stale for more than 2 min
- ✅ Timezone-correct local-day windows (DST and half-hour offsets tested). ESPN is queried by US-Eastern date (it rejects date ranges)
- ✅ EuroLeague: live state from the `Header` endpoint, only for games inside their playing window. Standings confirmed at `v3/.../rounds/{n}/basicstandings`. Unplayed games never show the API's placeholder 0–0
- ✅ SportScore: drops competitions covered by primary providers; no invented clocks or periods; attribution added automatically
- ✅ BALLDONTLIE: NBA fallback when `ENABLE_ESPN=false` (registry switches NBA capabilities to schedule-only). 🟡 Verified against docs only: no key available
- ✅ News: ESPN news JSON + RSS (CBS, Yahoo, Eurohoops, TalkBasket); excerpts at most 240 chars, de-duplicated, 15 per publisher, https-only links and images
- ✅ Endpoints: `GET /api/games`, `/api/games/live`, `/api/games/:id`, `/api/games/:id/boxscore`, `/api/games/:id/stats`, `/api/leagues/:id/standings`, `/api/leagues/:id/games`, `/api/news`; competition logos on `/api/leagues`
- ✅ Contract tests against **recorded real payloads** (`server/test/fixtures/`): 87 server tests
- ✅ Client: Home (live now, today's games with competition filter, news, logos), Scores (date strip, status and competition filters with counts, freshness, partial warnings, adaptive polling), News page with filters
- ✅ Verified live (2026-12-07): 65 games across 17 competitions; ESPN and EuroLeague match centres with box score, play-by-play, officials and attendance; official NBA, WNBA, NCAA (32 conferences) and EuroLeague standings
- 🟡 SportScore live status strings are not yet observed (only `finished` seen); unknown values render as "unavailable" with the provider's text
- 🟡 SportScore `/api/v1` (needs a free key) not verified
- ⬜ Logos for NCAAW, G League and FIBA (no verified TheSportsDB IDs; monogram fallback)

## Phase 4 — Core basketball ✅

- ✅ **Match centre** (`/games/:id`): broadcast-style header (logos, score, status, tip-off in your timezone, venue, freshness) and tabs:
  - Overview: score by quarter/half with OT columns, game leaders (points, rebounds, assists) computed from the real box score
  - Box score: home/away switch, 15 sortable columns, starters marked, totals row, DNP list with the provider's reason
  - Team stats: mirrored comparison bars (FG%, 3P%, FT% with splits, rebounds, assists, steals, blocks, turnovers, fouls)
  - Play-by-play: period filter, scoring-only switch, latest-first (default while live), running score
  - Game info: competition, date, tip-off, status, venue, attendance, officials, season, data source
  - Tabs are disabled with the provider's reason when data doesn't exist (e.g. SportScore games); polls every 30 s while live
- ✅ **Competition pages**: Overview (coverage, format, compact standings), Fixtures (next 7 days), Results (last 7 days), Standings, Teams (from the official table), all grouped by local date
- ✅ **Standings**: columns adapt to what each competition publishes (NBA: GP/W/L/PCT/GB/PF/PA/DIFF/STRK/Home/Away/Conf/L10; EuroLeague: no GB/streak, adds Form). Conference toggle, dropdown for 32 NCAA conferences, sortable, followed teams highlighted, "Official · Published by …" label
- ✅ **Home**: quick standings for your first followed league with standings (NBA by default)
- ✅ Server: `/api/leagues/:id/games?from=&to=` (max 14 days); ESPN date enumeration across multi-day windows
- ✅ Fixes found in testing: EuroLeague play-by-play running score (the feed only sends the scoring side's total; now carried from 0–0 and verified to end at the final score), all-caps EuroLeague venue names, competition logo missing in match payloads, 32-button conference strip replaced by a dropdown
- ✅ Verified live: NBA and EuroLeague match centres (box-score points sum to the final score), NBA/NCAA/EuroLeague standings, NBA fixtures, Home standings, mobile at 375 px with no overflow
- ✅ 117 tests (90 server + 27 client)
- ⬜ Standings season selector: free providers only publish the current season; the season is shown as a label instead
- ⬜ NBA division view (ESPN supplies conferences by default; divisions are a later enhancement)
- 🟡 All-caps names from EuroLeague are title-cased, so initials like "TJ" display as "Tj"

## Phase 5 — Teams & players ✅

- ✅ **Team profiles** (`/teams/:id`): header with team colour, location, venue, record and standing summary; tabs for Overview (next game, last 5 results, season averages), Fixtures, Results (full current season), Roster, Statistics, Standings (team highlighted, its conference pre-selected)
- ✅ **Rosters**: sortable; headshot, jersey, position, height, weight, age, nationality (EuroLeague) or college (US); follow any player from the list. EuroLeague rosters exclude staff and departed players
- ✅ **Player profiles** (`/players/:id`): bio (age, height, weight, birthplace or nationality, college, draft, experience), current-season tiles, last 5 games; Statistics tab with a season-by-season Recharts line (points, rebounds, assists, minutes) and a full table; Game log tab with per-game columns and a table; Career tab (team stints derived from season splits)
- ✅ Charts follow the dataviz rules: single series with no legend (the title names it), colour validated on the dark surface (all checks pass), 2 px line with ringed 8 px markers, 24 px max columns with 4 px rounded ends, hairline grid, hover tooltips, and the table as the accessible view
- ✅ **Global search** (`/api/search`): ESPN search filtered to basketball (NBA/WNBA/NCAAM/NCAAW, mapped via ids), EuroLeague and EuroCup clubs and players, competitions, and today's matches; word-prefix and accent-insensitive; grouped results, recent searches, loading, empty and partial states
- ✅ Honest gaps: EuroLeague game logs and career history (not in the free API), SportScore and BALLDONTLIE teams (`PROFILE_UNAVAILABLE`), players with no games this season (bio only, with reason), ESPN's ambiguous display date of birth (age shown instead)
- ✅ Contract tests on recorded team, roster, schedule, stats, athlete, game log, search and EuroLeague people/stats payloads: 135 tests (108 server + 27 client)
- ✅ Verified live: Jazz and Olympiacos profiles and rosters, LeBron James (24 seasons, 5 stints, 18-game log), EuroLeague players with and without stats, search for players, teams, clubs and matches; mobile with no overflow
- ⬜ Founded year (not in ESPN/EuroLeague payloads; TheSportsDB's free search is capped to one result, so not used)
- ⬜ Points allowed per game on team pages (not in the team statistics payload; PA totals are on the standings tab)

## Phase 6 — User functionality ✅

- ✅ Supabase Auth: email and password sign-up (with email confirmation), sign-in, sign-out, password reset by email, set new password (protected route), Google sign-in (button appears automatically if the provider is switched on); PKCE flow; plain-language error messages; no open redirects (`next` must be an in-app path)
- ✅ Guest mode unchanged: everything works without an account
- ✅ Server user API (`/api/user/*`): `requireUser` middleware verifies the JWT with Supabase Auth (cached 60 s) and queries **as the user** with RLS (no service-role key needed). Zod-validated favourites, sync (max 300), preferences and notification settings; `DATABASE_NOT_READY` until the schema exists
- ✅ Sync: on sign-in the device's guest favourites merge into the account, then the account's favourites, timezone and alert settings are adopted. While signed in, changes save optimistically and roll back with a visible message on failure. Sign-out removes account data from the device
- ✅ Notifications: per-type switches (opt-in), browser-permission handling (allowed / blocked / unsupported), in-page alert watcher for followed teams' games (starting soon, tip-off, halftime, final or team result), bell with unread badge and history, browser notifications when permitted. Alerts only for transitions actually observed, never from stale data
- ⛔ Background push while the app is closed (no push server on free hosting; stated in the UI)
- ⛔ Favourite player performance alerts (free sources don't update player stats reliably in-game; switch disabled with the reason)
- ✅ Migration re-runnable and `search_path` pinned on the trigger function
- ✅ 152 tests (116 server + 36 client): auth rejections, validation, provider mapping, alert rules, optimistic rollback
- ✅ `001_initial_schema.sql` applied (all six tables exist; anonymous reads and writes denied, verified live)
- ✅ `002_api_grants.sql` applied: signed-in users have table grants (RLS still scopes rows); anonymous access still fully denied (re-verified live)
- ✅ End-to-end test by the project owner on 2026-12-07: guest follows, sign-up, email confirmation, sign-in, favourites kept across sign-out and sign-in

## Phase 7 — News & PWA ✅

- ✅ News aggregation (from Phase 3): ESPN, CBS Sports, Yahoo Sports, Eurohoops, TalkBasket; excerpts only, links to publishers
- ✅ **Highlights**: official ESPN clips in the match centre (thumbnail, duration, age), opened on espn.com, never re-hosted (clips carry ads and region restrictions). EuroLeague, SportScore and BALLDONTLIE publish none for free; the section simply doesn't appear
- ✅ **Installable app**: web manifest (name, theme, standalone display, shortcuts to Scores and Favourites), 192/512 icons plus a maskable icon and Apple touch icon (generated from the logo), iOS meta tags; Install card in Settings (native prompt in Chromium, Share → Add to Home Screen on iOS, "installed" state)
- ✅ **Service worker** (Workbox, `src/sw.ts`): precached app shell (76 files, about 1.5 MB including the lazy chart and account chunks); SPA navigations served offline; sports API network-first with a 7-day saved copy; `/api/user/*` and provider probes never cached
- ✅ **Never stale as live**: saved responses are tagged `X-CourtSide-Offline`, so the app shows "showing saved data… not live"; saved games keep their original timestamps, so the stale-data rule removes any live treatment
- ✅ Gateway errors (502/503/504, e.g. a sleeping free host) fall back to saved data, like a network failure. Found in testing: the dev proxy returned 502 and the first version passed it through
- ✅ Offline with nothing saved: "You're offline, and this page hasn't been saved on this device yet."
- ✅ Update flow: a new version waits for "Reload" (never swaps mid-game); hourly update checks
- ✅ Verified in the production preview: service worker active and controlling, manifest served, API stopped → saved NBA page and standings shown with the banner, unsaved team page shows a clear error, API restarted → banner clears, update prompt applied the new worker
- ✅ 157 tests (118 server + 39 client)
- ⬜ Installing on a real phone (Android Chrome / iPhone Safari) needs HTTPS, so it can only be tested after deployment (Phase 8)

## Phase 8 — Testing, optimisation & deployment 🟡 (ready to deploy; waiting on GitHub/Render/Vercel accounts)

- ✅ Free-tier limits checked (Render, Vercel, Supabase, GitHub Actions) and documented in [DEPLOYMENT.md](DEPLOYMENT.md)
- ✅ **Playwright E2E** (57 tests, desktop + phone) against the production build with recorded API fixtures: every route without errors or horizontal overflow, 404, navigation, keyboard shortcut and tab keys, scores filters, follow and unfollow with persistence, match centre (sorting, play-by-play filter), search to team, team and player tabs, chart rendering, timezone setting, sign-up validation with zero auth calls, manifest and service worker
- ✅ **Accessibility** (axe, WCAG 2.1 AA, 11 pages): fixed colour contrast (faint text, live red, losing-team dimming), game links whose accessible name omitted the visible score (WCAG 2.5.3), and inline links distinguished only by colour (WCAG 1.4.1)
- ✅ Production hardening: configurable trusted proxy hops (otherwise the Vercel → Render hop would put every visitor in one rate-limit bucket), "Starting the server…" notice for free-tier cold starts, security headers and CSP (`vercel.json`), with E2E running under the same CSP
- ✅ Performance: route-level code splitting; charts (125 KB gzipped) and Supabase (57 KB) load only when needed; main bundle about 107 KB gzipped; immutable caching for hashed assets; precached app shell
- ✅ Deployment config: `vercel.json` (build, `/api` rewrite to Render, SPA fallback, headers), `render.yaml` (free web service, health check), `.node-version` (22), GitHub Actions CI
- ✅ Production server build verified locally (`NODE_ENV=production`)
- ✅ 215 automated tests in total (118 server + 40 client + 57 E2E)
- ⬜ Move the project from the temporary session folder to a permanent folder, `git init`, push to GitHub
- ⬜ Create the Render and Vercel services, set environment variables, add the production URL to Supabase auth settings
- ⬜ Live checks: health, sign-in on the deployed domain, install on Android and iPhone, offline on a phone
