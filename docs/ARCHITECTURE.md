# CourtSide — Architecture

## Overview

```
 Browser / PWA (React + Vite)                       Supabase
 ┌──────────────────────────────┐   auth (JWT)    ┌───────────────────────┐
 │ Pages → hooks (TanStack Query)├───────────────►│ Auth + Postgres (RLS) │
 │ Zustand: UI prefs, guest favs │◄───────────────┤ favourites, prefs     │
 └──────────────┬───────────────┘  favourites     └───────────▲───────────┘
                │ /api/* (JSON, no provider keys)              │ verifies JWT
 ┌──────────────▼──────────────────────────────────────────────┴───────────┐
 │ Express API (Node + TS)                                                  │
 │  routes → controllers → SportsDataService (router by competition)        │
 │                          │                                               │
 │   ┌──────────┬───────────┼───────────┬────────────┬─────────────┐        │
 │   │ espn     │ euroleague│ sportsDb  │ sportScore │ ballDontLie │ news   │
 │   │ Service  │ Service   │ Service   │ Service    │ Service     │ Service│
 │   └────┬─────┴─────┬─────┴─────┬─────┴──────┬─────┴──────┬──────┴───┬────┘
 │        └── fetchJson: timeout · retry+backoff · token-bucket limiter ┘    │
 │        └── TtlCache: per-key TTL · in-flight de-dupe · stale-on-error     │
 └──────────────────────────────────────────────────────────────────────────┘
```

### Key decisions

1. **Backend-for-frontend.** The browser never calls sports providers directly. This keeps keys
   server-side, lets one cache serve every user (essential with TheSportsDB at 30 req/min and
   BALLDONTLIE at 5 req/min), and lets us swap providers without touching the UI.
2. **Normalized models in a shared package** (`shared/`, imported by client and server as
   `@courtside/shared`). Components only see `Game`, `Team`, `Player` and so on, never provider JSON.
3. **Competition registry** (`server/src/config/competitions.ts`) is the single place that says which
   provider serves a competition and which features it supports. The UI reads the registry
   (`GET /api/leagues`) and hides or labels unsupported features instead of guessing.
4. **Prefixed global IDs.** Every entity ID is `provider:scope:externalId`
   (for example `espn:nba:401810123` or `euroleague:E2026:379`), so `GET /api/games/:id` can route to the
   right adapter without a lookup table, and IDs stay stable in favourites.
5. **Availability over invention.** Optional data is typed as
   `Availability<T> = { available: true, data } | { available: false, reason }`. Adapters return
   `available: false` with a human-readable reason. They never return zeros or guesses.
6. **No sports data in Postgres.** Supabase stores only user data (profiles, favourites, preferences).
   Favourite rows store the external ID plus a small display snapshot (name and logo) so the favourites
   list renders even when a provider is down.

## Caching and freshness

| Data | Fresh TTL | Stale fallback |
|---|---|---|
| Scoreboard with a live game | 20 s | 2 min, flagged `stale` |
| Scoreboard with no live games | 5 min | 1 h |
| Finished game box score / play-by-play | 24 h | 7 d |
| Live game box score | 30 s | 2 min, flagged |
| Standings | 15 min | 24 h |
| Teams, rosters | 12 h | 7 d |
| Player profile / season stats | 6 h | 7 d |
| News | 10 min | 24 h |

- **Stale-on-error.** If a refresh fails, the last good value is served with `meta.stale = true` and its
  `fetchedAt` time.
- **Never fake live.** The client shows the pulsing LIVE badge only when `status` is live **and** the
  response is not stale. Stale live games show "Updates paused · last update 2 min ago".
- **Client polling** (TanStack Query `refetchInterval`): 30 s when a visible game is live, 5 min
  otherwise, and paused when the tab is hidden.

## Reliability

- `fetchJson`: `AbortSignal` timeout (8 s by default). Retries network errors, timeouts, 429 and 5xx up to
  2 times with exponential backoff plus jitter, honouring `Retry-After`. It does not retry other 4xx errors.
- **Per-provider token bucket** set below the published limit (TheSportsDB 25/min, BALLDONTLIE 4/min,
  SportScore 6/min sustained, ESPN/EuroLeague 60/min). When the queue wait would exceed 5 s, the call fails
  fast with `RateLimitedError` and the cache serves stale data.
- **Provider fallback.** For NBA games: ESPN, then BALLDONTLIE (schedule and scores only). For other leagues
  there is no second source; the UI shows "Data unavailable".

## Security

- Secrets only in server environment variables, validated with Zod at boot. The server refuses to start on invalid config.
- `helmet`, a CORS allow-list (`CLIENT_ORIGIN`), `express-rate-limit` on `/api`, Zod validation of
  params and query strings, and a central error handler that never leaks stack traces in production.
- User endpoints verify the Supabase JWT server-side. Postgres RLS restricts every user table to
  `auth.uid() = user_id`. The Supabase **anon** key is public by design. The **service-role** key is server-only.

## Hosting (free tier; to be re-verified in Phase 8)

- **Frontend:** Vercel (static Vite build, SPA rewrites).
- **API:** Render free web service. It sleeps after about 15 minutes idle (cold start around 30–60 s), and
  the in-memory cache resets on sleep. The client shows a "Waking up the server…" state on slow first loads.
- **Auth + DB:** Supabase free tier. Projects pause after 7 days of inactivity.

## Request flow example: `GET /api/games?date=2026-12-07&tz=Europe/Kigali`

1. Zod validates `date` and `tz`. The local calendar day is converted to a UTC window (games are not all
   in one timezone, so a local day can span two provider dates).
2. `SportsDataService` asks each enabled competition adapter for games in that window, in parallel
   (`Promise.allSettled`).
3. Each adapter checks `TtlCache` and, on a miss, calls `fetchJson` through its limiter, then normalizes.
4. The response is `{ data: Game[], meta: { sources: SourceMeta[], partial: boolean } }`. `partial = true`
   when some provider failed, so the UI can say "Some competitions could not be loaded".
