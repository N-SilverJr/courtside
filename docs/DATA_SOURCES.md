# CourtSide — Data Source Research (Phase 1)

Research date: **2026-12-07**. Every claim marked ✅ was verified with a live HTTP request from a
development machine on that date. Claims marked 📄 come from provider documentation only.

## Summary

No single free provider covers everything CourtSide needs. The application therefore uses a
**multi-provider architecture**, where each competition is routed to the provider with the best
free coverage for it, and features with no free source render an explicit "unavailable" state.

| Provider | Key needed | Free limit | Verdict |
|---|---|---|---|
| ESPN public JSON (`site.api.espn.com`) | No | Not published (self-limit 60/min) | **Primary** for NBA, WNBA, NCAA M/W, G League, FIBA World Cup, Olympics. Unofficial — behind `ENABLE_ESPN` |
| EuroLeague public API (`api-live.euroleague.net`, `live.euroleague.net`) | No | Not published (self-limit 60/min) | **Primary** for EuroLeague and EuroCup |
| TheSportsDB v1 (key `123`) | Free shared key | 30 req/min; most list endpoints capped (see below) | **Enrichment**: team/player images, bios, league metadata |
| SportScore widget API | No (optional free key for v1) | ~10,000 req/day/IP | **Breadth**: recent and live scores for leagues nobody else covers. Requires visible attribution |
| BALLDONTLIE | Free key | 5 req/min; teams/players/games only | **Fallback** for NBA games if ESPN is disabled |
| RSS feeds | No | Self-limit; cached 10 min | **News** |

## A. ESPN public JSON endpoints

ESPN retired its official developer API in 2014. The endpoints below power ESPN's own website and apps.
They are **undocumented and unofficial**, and no published terms of use cover them. The project owner
approved their use behind a feature flag (`ENABLE_ESPN`, default `true`). If ESPN changes or blocks them,
set the flag to `false` and the app degrades to the other providers.

Verified ✅:

| Endpoint | Data |
|---|---|
| `/apis/site/v2/sports/basketball/{league}/scoreboard?dates=YYYYMMDD` | Games for a date: status, period, `displayClock`, scores, per-period linescores, venue, attendance |
| `/apis/site/v2/sports/basketball/{league}/summary?event={id}` | `boxscore` (player + team stats), `plays` (play-by-play, 472 plays in a sampled NBA game), `gameInfo` (venue, officials, attendance), `standings`, `leaders`, `injuries`, `news`, `videos` |
| `/apis/site/v2/sports/basketball/{league}/news` | Headlines with images and links |
| `/apis/v2/sports/basketball/{league}/standings` | Official conference/division standings |

League slugs verified ✅: `nba`, `wnba`, `mens-college-basketball`, `womens-college-basketball`,
`nba-development` (G League), `fiba` (FIBA World Cup), `mens-olympics-basketball`,
`womens-olympics-basketball`, `nbl` (Australia, sparse coverage).

**Date ranges are rejected** (`dates=YYYYMMDD-YYYYMMDD` → HTTP 400 ✅), so CourtSide makes one call per US-Eastern date overlapping the user's local day. College scoreboards need `groups=50` to include all of Division I.

Status mapping: `status.type.state` is `pre` / `in` / `post`, and `status.type.name` gives detail
(`STATUS_HALFTIME`, `STATUS_END_PERIOD`, `STATUS_POSTPONED`, `STATUS_CANCELED`, `STATUS_FINAL`).
NCAA men's games use **two halves**, not quarters, so period labels are derived per league.

Attribution: none required by terms (there are none), but the UI labels ESPN as the source.

## B. EuroLeague public API

A public API (with a Swagger UI at `api-live.euroleague.net/swagger`) used by the EuroLeague's own sites. No key.

Verified ✅:

| Endpoint | Data |
|---|---|
| `api-live.euroleague.net/v2/competitions/{E|U}/seasons/{E2026|U2026}/games` | Full season schedule and results for EuroLeague (`E`) and EuroCup (`U`) |
| `live.euroleague.net/api/Boxscore?gamecode={n}&seasoncode=E2026` | Box score, quarter scores, **referees**, **attendance**, `Live` flag |
| `live.euroleague.net/api/PlaybyPlay?gamecode={n}&seasoncode=E2026` | Play-by-play by quarter |

Confirmed in Phase 3 ✅:
- Standings: `api-live.euroleague.net/v3/competitions/{E|U}/seasons/{code}/rounds/{n}/basicstandings`. CourtSide uses the latest regular-season round that has been played.
- Live state: `live.euroleague.net/api/Header?gamecode=&seasoncode=` gives `Live`, scores, `Quarter` and `RemainingPartialTime`. Future games return an empty body.
- Clubs: `v2/competitions/{E|U}/seasons/{code}/clubs`, with crest images.
- The season list sends `score: 0` for unplayed games; CourtSide treats it as no score.
Season codes use the start year: the 2026-27 season is `E2026`.

### Profiles and search (verified ✅ in Phase 5)

- ESPN `site/v2/.../teams/{id}`, `/roster`, `/schedule` (the full season), `/statistics` (per-game team averages)
- ESPN `common/v3/.../athletes/{id}` (bio), `/stats` (per-season averages, with a team map), `/gamelog` (current season per game)
- ESPN `apis/search/v2?query=`: mixed sports. CourtSide keeps only uids `s:40~l:{46|59|41|54}` (NBA, WNBA, NCAAM, NCAAW)
- The display date of birth is locale-formatted (`30/12/1984`), so CourtSide shows age only
- EuroLeague `v2/.../clubs[/{code}[/people]]` (rosters include staff and departed players, filtered by `type=J` and `endDate`), `v3/.../statistics/{players|teams}/traditional?statisticMode=PerGame` (lists only players who have played). No per-player game log (`/gamelog` returns 404)

## C. TheSportsDB (free key `123`)

📄 Free tier: **30 requests/minute**. Exceeding it returns HTTP 429, or a Cloudflare `error code: 1015` ✅
(we hit this during research after about 15 rapid calls). All v2 endpoints are premium.

Free result caps, measured ✅:

| Endpoint | Free result count |
|---|---|
| `eventsday.php?d=&s=Basketball` | **3** events only |
| `eventsseason.php` | 15 events |
| `eventspastleague.php` / `eventsnextleague.php` | 1 event |
| `lookup_all_players.php?id=` | 10 players |
| `search_all_teams.php?l=` | 10 teams |
| `searchteams.php` / `searchplayers.php` | 1 result |
| `search_all_leagues.php?s=Basketball` | 5 leagues |
| `lookuptable.php` (standings) | Empty for basketball (📄 free standings are limited to featured soccer leagues) |
| `livescore.php?s=Basketball` | 21 live/recent games. 📄 Docs list livescores as **premium**, so this is treated as unreliable and **not used** |

Conclusion: too capped for fixtures, standings or rosters. Use it for **images and descriptive metadata**
(badges, logos, player cutouts, founding year, stadium, biographies). Quarter scores also appear inside
`strResult` as HTML text, which is not reliable enough to parse as primary data.

Image licensing: 📄 the docs say most artwork is fan-created and do not state image terms. CourtSide
hot-links provider URLs, labels the source, and does not re-host images.

## D. SportScore

`sportscore.com/developers/` sits behind a Cloudflare bot check (HTTP 403 to automated clients).
Details come from the third-party listing at sportsapis.dev, cross-checked against the live widget endpoint.

Verified ✅: `GET https://sportscore.com/api/widget/matches/?sport=basketball&limit=N` returns
recent/live matches across competitions (NCAA, Europe, Asia and more). Fields: team names and logos,
scores as strings, `status` / `status_text`, `live_minute`, ISO `time`, competition name and slug,
country. The tested `status` and `date` query parameters made the endpoint return a non-JSON response,
so **it cannot be filtered by date**. It is a rolling recent/live window of at most 50 matches.

📄 Limits: about 10,000 requests per 24 hours per IP on the widget endpoints. Responses are cached 60 s upstream.
📄 **Attribution required**: a visible, crawlable dofollow "Powered by SportScore" link to
`https://sportscore.com/` on every page that shows its data. CourtSide renders this in the footer
whenever SportScore data is on screen.
📄 An optional free key (registered by email) unlocks `/api/v1/` endpoints, including day-by-day fixtures.
To do in Phase 3: register a key and verify those endpoints, since the OpenAPI file could not be fetched.

No box scores, player stats or play-by-play.

## E. BALLDONTLIE

Verified ✅: unauthenticated requests return HTTP 401, so a free key is required.
📄 Free tier: **5 requests/minute**. It gives NBA **teams, players and games only**. Game player stats,
box scores, season averages, standings, leaders and play-by-play need paid tiers (from $9.99/month), so
**CourtSide does not use them**. Auth header: `Authorization: <key>` (no `Bearer`).

Role: an optional NBA schedule and roster fallback when `ENABLE_ESPN=false`. The app works without a key.

## F. FIBA

- `fiba.basketball/en/news/fcom-news-news-feeds` exists, but it is a legacy page that lists **no feed URLs**.
- `/rss`, `/en/rss`, `/rss/news` and `about.fiba.basketball/en/rss` all return HTTP 403 ✅.
- No public FIBA data API was found. FIBA tournaments are covered through ESPN (`fiba`, Olympics slugs).

CourtSide will **not scrape** fiba.basketball. FIBA news coverage comes from third-party feeds that cover FIBA events.

## G. News RSS feeds (verified ✅ item counts)

| Feed | Items | Notes |
|---|---|---|
| `espn.com/espn/rss/nba/news` | 46 | Contains some Spanish-language items; filter by `language` where present |
| `espn.com/espn/rss/ncb/news` | 7 | College basketball |
| `cbssports.com/rss/headlines/nba/` | 36 | |
| `sports.yahoo.com/nba/rss.xml` | 50 | |
| `eurohoops.net/en/feed/` | 20 | EuroLeague and European coverage |
| `talkbasket.net/feed` | 100 | International and FIBA coverage |
| `euroleaguebasketball.net/rss`, `hoopshype.com/feed/` | 0 | Not usable |

CourtSide stores and shows only the headline, summary/excerpt, thumbnail, publisher, date and link.
It never shows full article bodies.

## Highlights

- ESPN `summary.videos[]` ✅: official clips with `headline`, `duration` (seconds), `thumbnail`, `links.web.href` (espn.com page). CourtSide links to the espn.com page; it doesn't embed or re-host the video files, which carry ads and region restrictions.
- No free highlight source was found for EuroLeague, SportScore or BALLDONTLIE. TheSportsDB's highlight endpoint is listed as premium, and YouTube's Data API needs a key and quota.

## Feature support matrix (what is genuinely supportable for free)

| Feature | NBA / WNBA / NCAA / G League | EuroLeague / EuroCup | FIBA WC / Olympics | Other leagues (NBL, ACB, CBA, BAL…) |
|---|---|---|---|---|
| Scores by date | ✅ ESPN | ✅ EuroLeague | ✅ ESPN (during events) | ⚠️ SportScore recent/live window only |
| Live clock + period | ✅ ESPN | ✅ EuroLeague live API | ✅ ESPN | ⚠️ `live_minute` only |
| Quarter scores | ✅ | ✅ | ✅ | ❌ |
| Box score | ✅ | ✅ | ✅ (when published) | ❌ unavailable state |
| Play-by-play | ✅ | ✅ | ⚠️ varies | ❌ |
| Officials / attendance | ✅ | ✅ | ⚠️ | ❌ |
| Official standings | ✅ ESPN | 🔍 path to confirm | ✅ | ❌ |
| Team roster | ✅ ESPN | 🔍 Phase 3 | ⚠️ | ⚠️ TheSportsDB (10-player cap) |
| Player season stats / game log | ✅ ESPN | ✅ from box scores | ⚠️ | ❌ |
| Images | ESPN + TheSportsDB | EuroLeague + TheSportsDB | ESPN | TheSportsDB / SportScore logos |
| News | ✅ RSS | ✅ RSS | ✅ RSS (third-party) | ⚠️ RSS |

Legend: ✅ supported · ⚠️ partial · ❌ not available for free · 🔍 needs confirmation in Phase 3.

## Notification delivery

Browser notifications on the open page work for free. **Background Web Push** (app closed) needs a server that
watches games and sends pushes. On Render's free tier the server sleeps after 15 minutes of inactivity,
so background delivery cannot be guaranteed for free. The plan is in-page notifications plus Web Push as a
documented, best-effort extension (Phase 6). Hosting limits will be re-verified in Phase 8.
