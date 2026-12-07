# CourtSide

A basketball companion app with live scores, match centres, box scores, standings, teams, players
and news, built entirely on free data sources and free hosting tiers.

> **Status: feature-complete and tested** (215 automated tests). Deployment config is ready; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). See [docs/CHECKLIST.md](docs/CHECKLIST.md).

## Data sources at a glance

| Competition | Provider | Live | Box score | Standings |
|---|---|---|---|---|
| NBA, WNBA, NCAA M/W, G League, FIBA World Cup | ESPN public JSON *(unofficial, toggleable)* | ✅ | ✅ | ✅ |
| EuroLeague, EuroCup | EuroLeague public API | ✅ | ✅ | 🔍 |
| Other leagues | SportScore (recent/live window) | ⚠️ | ❌ | ❌ |
| Images and metadata | TheSportsDB | | | |
| News | RSS (ESPN, CBS Sports, Yahoo, Eurohoops, TalkBasket) | | | |

The full evidence and limits are in [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md). CourtSide never invents data:
when a provider can't supply a feature, the UI says so.

## Tech stack

- **Client:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Zustand, Lucide
- **Server:** Node.js, Express 5, TypeScript, Zod, helmet, express-rate-limit; bundled with tsup
- **Shared:** `@courtside/shared`, the normalized models used by both sides
- **Data:** Supabase (Postgres + Auth + RLS) for user data only
- **Tests:** Vitest (Playwright from Phase 8)

## Project structure

```
courtside/
├── client/      React app (src/pages, components, hooks, services, stores, styles…)
├── server/      Express API (src/config, routes, controllers, middleware, services/sports, utils)
├── shared/      Normalized types + ID helpers shared by client and server
├── database/    SQL migrations (Supabase)
└── docs/        Architecture, data-source research, design system, requirements checklist
```

## Getting started

Requires **Node.js ≥ 20.19** (developed on 26 LTS) and npm.

```powershell
npm install
```

```powershell
Copy-Item .env.example server/.env
```

```powershell
npm run dev
```

- API: http://localhost:4000/api/health
- Web: http://localhost:5173 (proxies `/api` to the server)
- Component reference (dev only): http://localhost:5173/dev/design

No API keys are needed to run Phase 1: ESPN, EuroLeague, SportScore widgets and RSS are keyless, and
TheSportsDB uses its free shared key `123`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API (tsx watch) + web (Vite) together |
| `npm test` | Server and client unit tests (Vitest) |
| `npm run test:e2e` | Playwright end-to-end, accessibility and PWA tests on the production build ([docs/TESTING.md](docs/TESTING.md)) |
| `npm run typecheck` | Type-checks shared, server and client |
| `npm run build` | Production builds: `server/dist` and `client/dist` (includes the service worker) |
| `npm run preview -w client` | Serve the production client on :4173 (proxies `/api` to :4000). The service worker only runs here and in production, not in `npm run dev` |

## Installable app (PWA) and offline use

- Install from Settings → Install app (Chrome, Edge, Android), or Share → Add to Home Screen on iPhone. Installing requires HTTPS (or localhost).
- Pages and data you've viewed stay available offline for 7 days. A banner says when you're seeing saved data, and saved scores are never shown as live.
- Account data is never cached by the service worker.

## Environment variables

See [.env.example](.env.example). Summary:

| Variable | Where | Required | Notes |
|---|---|---|---|
| `PORT`, `CLIENT_ORIGIN`, `NODE_ENV` | server | no | Defaults to 4000 and `http://localhost:5173` |
| `ENABLE_ESPN` / `ENABLE_EUROLEAGUE` / `ENABLE_SPORTSCORE` | server | no | Provider feature flags (default `true`) |
| `THESPORTSDB_API_KEY` | server | no | Defaults to the free key `123` |
| `BALLDONTLIE_API_KEY` | server | no | Free key; NBA fallback only |
| `SPORTSCORE_API_KEY` | server | no | Free key; unlocks v1 endpoints |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | server | Phase 6 | Service-role key must never reach the client |
| `VITE_API_BASE_URL` | client | production | Deployed API origin |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | client | Phase 6 | The anon key is public by design |

## API registration (all free)

- **BALLDONTLIE** (optional): sign up at https://app.balldontlie.io and copy the key.
- **SportScore** (optional): request a key at https://sportscore.com/developers/api/key/.
- **Supabase** (Phase 6): create a project at https://supabase.com, then go to Project Settings → API for the URL and keys.

## Accounts setup (Supabase)

1. Create a free project at supabase.com.
2. Copy the **Project URL** and **anon** key into `server/.env` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) and `client/.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). The service-role key is **not** needed: the API acts as the signed-in user, so Row Level Security applies.
3. **Authentication → URL Configuration:** Site URL `http://localhost:5173`; add `http://localhost:5173/**` to Redirect URLs (add your production URL when deploying).
4. Optional: enable **Google** under Authentication → Providers. The sign-in button appears automatically.
5. Run the database migration below.

## Database setup

Open the Supabase SQL editor and run, in order, [001_initial_schema.sql](database/migrations/001_initial_schema.sql) and [002_api_grants.sql](database/migrations/002_api_grants.sql). The second grants signed-in users table access (some projects don't grant it by default); anonymous visitors get none.
It creates profiles, favourites (teams, players, leagues), notification preferences and user preferences, with
RLS so each user can only access their own rows. A sign-up trigger creates the profile and preference rows.

## Current API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Liveness and uptime |
| GET | `/api/providers?probe=true` | Provider status, limits, attribution; probes cached 5 min |
| GET | `/api/leagues` | Enabled competitions with capability flags and logos |
| GET | `/api/leagues/:id` | One competition |
| GET | `/api/leagues/:id/standings` | Official standings (404 `STANDINGS_UNAVAILABLE` where unsupported) |
| GET | `/api/leagues/:id/games?date=&tz=` or `?from=&to=&tz=` | One competition's games for a local day or range (max 14 days) |
| GET | `/api/games?date=YYYY-MM-DD&tz=Area/City&league=nba,euroleague` | All games for a local day |
| GET | `/api/games/live` | Games in progress |
| GET | `/api/games/:id` | Match centre: game, info, box score, play-by-play (each with availability) |
| GET | `/api/games/:id/boxscore` · `/stats` | Box score · team totals |
| GET | `/api/teams/:id` · `/roster` · `/games` | Team profile, roster, full-season schedule |
| GET | `/api/players/:id` · `/gamelog` | Player bio, season averages, career · per-game log |
| GET | `/api/search?q=&tz=` | Competitions, teams, players, today's matches |
| GET/POST | `/api/user/favorites` · `POST /api/user/favorites/sync` · `DELETE /api/user/favorites/:kind/:id` | Account favourites (Bearer token required) |
| GET/PUT | `/api/user/preferences` · `/api/user/notifications` | Account settings (Bearer token required) |
| GET | `/api/news?tag=nba\|wnba\|ncaa\|europe\|international&limit=` | Aggregated headlines |

Every response uses the envelope `{ data, meta: { generatedAt, sources, partial, attributions } }`.
Errors use `{ error: { code, message, requestId } }`. When one provider fails, the others still return data and the response has `meta.partial = true` plus `meta.warnings`.

## Deployment (free tiers)

Step-by-step guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Summary:

- **Web:** Vercel, using `vercel.json` (builds `client`, rewrites `/api/*` to Render, sets security headers). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **API:** Render free web service from `render.yaml` (build `npm ci --include=dev && npm run build -w server`, start `npm run start -w server`, health check `/api/health`).
  The free instance sleeps after about 15 minutes idle (cold start around 30–60 s) and its in-memory cache resets.
- **DB/Auth:** Supabase free tier. Projects pause after a week without activity.

## Known limitations

- ESPN endpoints are unofficial and may change without notice. Disable them with `ENABLE_ESPN=false`.
- TheSportsDB's free key caps most list results (for example 10 players per team).
- SportScore's free widget data cannot be queried by date and has no box scores.
- No public FIBA data API or working FIBA RSS feed was found.
- Background push notifications can't be guaranteed on sleeping free hosts.
