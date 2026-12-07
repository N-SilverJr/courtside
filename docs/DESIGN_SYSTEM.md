# CourtSide — Design System

Live reference: `npm run dev`, then open http://localhost:5173/dev/design (development builds only; fictional sample data).

## Direction

Dark-first sports broadcast: condensed uppercase display type, dense tabular numbers, hairline borders,
small radii (2–6 px), one warm accent and one cool accent. Information density takes priority over decoration:
no hero headers, no gradients, and cards only where grouping helps.

## Tokens (`client/src/styles/index.css`, Tailwind v4 `@theme`)

| Token | Value | Use |
|---|---|---|
| `court-bg` / `bg-2` / `card` / `raised` | `#0B0F14` `#121923` `#18212D` `#1E2937` | Surfaces; lighter means higher |
| `court-border` / `border-strong` | `#273449` `#364761` | Hairlines, hover borders |
| `court-text` / `muted` / `faint` | `#F8FAFC` `#94A3B8` `#64748B` | Text hierarchy |
| `court-amber` | `#F59E0B` | Brand, selection, active nav, primary buttons |
| `court-sky` | `#38BDF8` | Links, focus ring, info |
| `court-live` | `#EF4444` | **Reserved for LIVE only** (plus destructive actions) |
| `court-ok` / `court-warn` | `#22C55E` `#EAB308` | Available / stale or attention |

Type: Inter Variable (UI), Barlow Condensed 500–700 (`.display`: titles, section headers, big scores).
Scale: 28 px page title, 16 px section header, 14 px body, 12 px meta, 11 px `.eyebrow`.
Use `.tabular` for every score and stat column.

## Rules

1. **Live is earned.** Red and the pulsing dot only appear when `displayState()` returns `live`/`break`.
   Stale data shows grey with "Updates paused".
2. **Missing is a dash, never 0.** Use `formatStat()`/`formatPct()`.
3. **Unavailable is explained.** Use `PendingFeature` (not built yet), `EmptyState` (nothing to show) or
   `ErrorState` (failed, with retry), or disable a tab with a hint when the competition can't support it.
4. **Mobile is designed, not shrunk.** Bottom bar under 768 px, icon rail from 768 px, full sidebar from 1024 px.
   Tables scroll horizontally with a sticky first column. Touch targets are at least 36 px.
5. **Accessible by default.** Visible focus ring, skip link, ARIA tabs/switch/radiogroup, `aria-sort`,
   labelled icon buttons, `prefers-reduced-motion` respected.

## Components (`client/src/components`)

`common/` Button · IconButton · ButtonLink · Badge · StatusBadge · LiveDot · Section · PageHeader · Tabs/TabPanel ·
SegmentedControl · DataTable · Modal · TextInput · SearchInput · Select · Field · Switch · Skeleton/SkeletonList ·
EmptyState · ErrorState · PendingFeature · EntityLogo · FollowButton · Freshness

`games/` GameCard (featured tile) · GameRow (score list row)  `leagues/` CompetitionRow · CompetitionTile · CapabilityList

`navigation/` Sidebar · BottomNav · TopBar · NotificationsButton · AttributionFooter · SkipLink · Logo
