/**
 * CourtSide normalized data model.
 *
 * UI components depend ONLY on these types — never on raw provider payloads.
 * Rule: when a provider does not supply a value, use `null` (scalars) or an
 * `Availability` with `available: false` (whole features). Never default to 0.
 */

/* ------------------------------------------------------------------ */
/* Providers & provenance                                              */
/* ------------------------------------------------------------------ */

export const PROVIDER_IDS = [
  'espn',
  'euroleague',
  'thesportsdb',
  'sportscore',
  'balldontlie',
  'rss',
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

/** Where a piece of data came from and how fresh it is. */
export interface SourceMeta {
  provider: ProviderId;
  /** ISO timestamp of when the server fetched this from the provider. */
  fetchedAt: string;
  /** True when served from cache after a failed refresh (beyond fresh TTL). */
  stale: boolean;
}

/** Feature-level availability: either real data, or an explanation. */
export type Availability<T> =
  | { available: true; data: T; source: SourceMeta }
  | { available: false; reason: string };

/**
 * Global entity ID: `${provider}:${scope}:${externalId}`
 * e.g. `espn:nba:401810123`, `euroleague:E2026:379`, `thesportsdb:team:134873`.
 */
export type EntityId = string;

/* ------------------------------------------------------------------ */
/* Competitions                                                        */
/* ------------------------------------------------------------------ */

export type CompetitionCategory =
  | 'nba'
  | 'wnba'
  | 'ncaa'
  | 'euroleague'
  | 'fiba'
  | 'other';

export interface CompetitionCapabilities {
  scores: boolean;
  /** Can be queried for an arbitrary date (vs. rolling recent/live window). */
  scheduleByDate: boolean;
  liveClock: boolean;
  periodScores: boolean;
  boxScore: boolean;
  playByPlay: boolean;
  standings: boolean;
  rosters: boolean;
  playerStats: boolean;
}

export interface CompetitionRef {
  id: string; // registry slug, e.g. "nba", "euroleague"
  name: string;
  shortName: string;
  logoUrl: string | null;
}

export interface Competition extends CompetitionRef {
  category: CompetitionCategory;
  region: string;
  gender: 'men' | 'women';
  currentSeason: string | null;
  /** 'quarters' (4×10/12 min) or 'halves' (NCAA men). */
  periodFormat: 'quarters' | 'halves';
  primaryProvider: ProviderId;
  capabilities: CompetitionCapabilities;
  /** Short human note on coverage limits, shown in the UI. */
  coverageNote: string | null;
}

/* ------------------------------------------------------------------ */
/* Teams & players                                                     */
/* ------------------------------------------------------------------ */

export interface TeamRef {
  id: EntityId;
  name: string;
  shortName: string | null;
  abbreviation: string | null;
  logoUrl: string | null;
}

export interface Team extends TeamRef {
  location: string | null;
  competition: CompetitionRef | null;
  foundedYear: number | null;
  venue: string | null;
  primaryColor: string | null;
  description: string | null;
  source: SourceMeta;
}

export interface PlayerRef {
  id: EntityId;
  name: string;
  headshotUrl: string | null;
}

export interface Player extends PlayerRef {
  firstName: string | null;
  lastName: string | null;
  team: TeamRef | null;
  jersey: string | null;
  position: string | null;
  /** Display string as supplied (e.g. 6' 9" or 206 cm) — not converted. */
  height: string | null;
  weight: string | null;
  dateOfBirth: string | null; // ISO date
  age: number | null;
  nationality: string | null;
  birthPlace: string | null;
  biography: string | null;
  source: SourceMeta;
}

/* ------------------------------------------------------------------ */
/* Games                                                               */
/* ------------------------------------------------------------------ */

export const GAME_STATUSES = [
  'scheduled',
  'live',
  'halftime',
  'quarter_break',
  'overtime',
  'finished',
  'postponed',
  'cancelled',
  'unavailable',
] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

/** Statuses during which the game is in progress. */
export const IN_PROGRESS_STATUSES: readonly GameStatus[] = [
  'live',
  'halftime',
  'quarter_break',
  'overtime',
];

export interface GameTeam extends TeamRef {
  score: number | null;
  /** Points per period in order (Q1..Q4, OT1..). null if not supplied. */
  periodScores: number[] | null;
  winner: boolean | null;
  record: string | null; // e.g. "12-8", if supplied
}

export interface Game {
  id: EntityId;
  provider: ProviderId;
  competition: CompetitionRef;
  season: string | null;
  /** ISO 8601 UTC start time. */
  startTime: string;
  /** False when the provider marks the time as TBD. */
  startTimeConfirmed: boolean;
  status: GameStatus;
  /** Provider's own status text, e.g. "End of 3rd", "Final/OT". */
  statusDetail: string | null;
  /** Current period number (1-based) when in progress. */
  period: number | null;
  /** Human label, e.g. "Q3", "H2", "OT1". */
  periodLabel: string | null;
  /** Game clock as supplied ("4:32"). Only set while in progress. */
  clock: string | null;
  home: GameTeam;
  away: GameTeam;
  venue: { name: string; city: string | null } | null;
  /** Which detail views the provider can supply for this game. */
  detail: { boxScore: boolean; playByPlay: boolean; teamStats: boolean };
  source: SourceMeta;
}

/* ------------------------------------------------------------------ */
/* Match centre                                                        */
/* ------------------------------------------------------------------ */

/** Shooting split, e.g. 8-15. */
export interface MadeAttempted {
  made: number;
  attempted: number;
}

export interface PlayerGameLine {
  player: PlayerRef;
  jersey: string | null;
  position: string | null;
  starter: boolean | null;
  didNotPlay: boolean;
  dnpReason: string | null;
  minutes: string | null;
  points: number | null;
  rebounds: number | null;
  offensiveRebounds: number | null;
  defensiveRebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  fouls: number | null;
  plusMinus: number | null;
  fieldGoals: MadeAttempted | null;
  threePointers: MadeAttempted | null;
  freeThrows: MadeAttempted | null;
}

export interface TeamGameStats {
  team: TeamRef;
  fieldGoals: MadeAttempted | null;
  threePointers: MadeAttempted | null;
  freeThrows: MadeAttempted | null;
  rebounds: number | null;
  offensiveRebounds: number | null;
  defensiveRebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  fouls: number | null;
}

export interface BoxScore {
  home: { team: TeamRef; players: PlayerGameLine[]; totals: TeamGameStats | null };
  away: { team: TeamRef; players: PlayerGameLine[]; totals: TeamGameStats | null };
}

export interface PlayByPlayEvent {
  id: string;
  period: number;
  clock: string | null;
  text: string;
  teamId: EntityId | null;
  homeScore: number | null;
  awayScore: number | null;
  scoringPlay: boolean;
}

export interface GameInfo {
  venue: { name: string; city: string | null } | null;
  attendance: number | null;
  officials: string[] | null;
}

/** Official highlight clip, linked to the publisher (never re-hosted). */
export interface Highlight {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  url: string;
  publisher: string;
  publishedAt: string | null;
}

export interface GameDetail {
  game: Game;
  info: GameInfo;
  boxScore: Availability<BoxScore>;
  playByPlay: Availability<PlayByPlayEvent[]>;
  highlights: Availability<Highlight[]>;
}

/* ------------------------------------------------------------------ */
/* Standings                                                           */
/* ------------------------------------------------------------------ */

export interface StandingsRow {
  position: number;
  team: TeamRef;
  gamesPlayed: number | null;
  wins: number | null;
  losses: number | null;
  winPct: number | null;
  pointsFor: number | null;
  pointsAgainst: number | null;
  pointDifferential: number | null;
  gamesBehind: number | null;
  streak: string | null;
  /** Extra provider-specific columns (e.g. "Home", "Last 10"). */
  extra: Record<string, string>;
}

export interface StandingsGroup {
  id: string;
  name: string; // "Eastern Conference", "Regular Season"
  rows: StandingsRow[];
}

export interface Standings {
  competition: CompetitionRef;
  season: string | null;
  /** 'official' = provider-published; 'calculated' = derived by CourtSide from results. */
  kind: 'official' | 'calculated';
  groups: StandingsGroup[];
  source: SourceMeta;
}

/* ------------------------------------------------------------------ */
/* Player stats                                                        */
/* ------------------------------------------------------------------ */

export interface PlayerSeasonAverages {
  season: string;
  competition: CompetitionRef;
  team: TeamRef | null;
  gamesPlayed: number | null;
  minutes: number | null;
  points: number | null;
  rebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  fieldGoalPct: number | null;
  threePointPct: number | null;
  freeThrowPct: number | null;
}

export interface PlayerGameLogEntry {
  gameId: EntityId;
  date: string;
  opponent: TeamRef;
  homeAway: 'home' | 'away';
  result: 'W' | 'L' | null;
  score: string | null;
  line: PlayerGameLine;
}

/* ------------------------------------------------------------------ */
/* Team & player profiles                                              */
/* ------------------------------------------------------------------ */

export interface RosterEntry {
  player: PlayerRef;
  jersey: string | null;
  position: string | null;
  height: string | null;
  weight: string | null;
  age: number | null;
  nationality: string | null;
  /** e.g. college or previous club, when supplied */
  background: string | null;
}

/** Season per-game team averages as published by the provider. */
export interface TeamSeasonStats {
  season: string | null;
  gamesPlayed: number | null;
  pointsPerGame: number | null;
  pointsAllowedPerGame: number | null;
  reboundsPerGame: number | null;
  assistsPerGame: number | null;
  stealsPerGame: number | null;
  blocksPerGame: number | null;
  turnoversPerGame: number | null;
  fieldGoalPct: number | null;
  threePointPct: number | null;
  freeThrowPct: number | null;
}

export interface TeamProfile {
  team: Team;
  /** Overall record, e.g. "18-6". */
  record: string | null;
  /** Provider summary, e.g. "1st in Eastern Conference". */
  standingSummary: string | null;
  stats: Availability<TeamSeasonStats>;
}

export interface PlayerCareerStint {
  team: TeamRef;
  from: string;
  to: string;
}

export interface PlayerProfile {
  player: Player;
  competition: CompetitionRef | null;
  draft: string | null;
  experience: string | null;
  college: string | null;
  seasonAverages: Availability<PlayerSeasonAverages[]>;
  /** Teams by season, derived from the provider's season splits. */
  career: Availability<PlayerCareerStint[]>;
}

/* ------------------------------------------------------------------ */
/* News & search                                                       */
/* ------------------------------------------------------------------ */

export interface NewsArticle {
  id: string;
  headline: string;
  summary: string | null;
  url: string;
  imageUrl: string | null;
  publisher: string;
  publishedAt: string | null;
  tags: string[];
}

export type SearchEntityType = 'team' | 'player' | 'competition' | 'game';

export interface SearchResult {
  type: SearchEntityType;
  id: EntityId;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
}

/* ------------------------------------------------------------------ */
/* User data                                                           */
/* ------------------------------------------------------------------ */

export type FavouriteKind = 'team' | 'player' | 'league';

export interface Favourite {
  kind: FavouriteKind;
  /** Global entity id (teams/players) or competition slug (leagues). */
  id: string;
  name: string;
  imageUrl: string | null;
  addedAt: string;
}

export const NOTIFICATION_TYPES = [
  'game_starting_soon',
  'game_started',
  'halftime',
  'final_score',
  'favorite_team_result',
  'favorite_player_performance',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type NotificationPreferences = Record<NotificationType, boolean>;

export interface UserPreferences {
  /** IANA timezone; null = device timezone. */
  timezone: string | null;
  theme: 'dark' | 'light' | 'system';
  language: string;
}

/* ------------------------------------------------------------------ */
/* API envelopes                                                       */
/* ------------------------------------------------------------------ */

export interface ApiMeta {
  generatedAt: string;
  sources: SourceMeta[];
  /** True when at least one provider needed for this response failed. */
  partial: boolean;
  /** Provider attributions that must be displayed with this data. */
  attributions: Attribution[];
  /** Human-readable notes about missing parts of a partial response. */
  warnings?: string[];
}

export interface Attribution {
  provider: ProviderId;
  label: string;
  url: string;
}

export interface ApiSuccess<T> {
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
  };
}

/* ------------------------------------------------------------------ */
/* Provider status (GET /api/providers)                                */
/* ------------------------------------------------------------------ */

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  role: string;
  enabled: boolean;
  configured: boolean;
  official: boolean;
  rateLimit: string;
  attribution: Attribution | null;
  notes: string[];
  probe: {
    ok: boolean;
    latencyMs: number | null;
    checkedAt: string;
    message: string;
  } | null;
}
