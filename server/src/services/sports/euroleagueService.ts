import {
  encodeId,
  type Availability,
  type BoxScore,
  type Game,
  type GameDetail,
  type GameStatus,
  type GameTeam,
  type PlayByPlayEvent,
  type PlayerGameLine,
  type SourceMeta,
  type Standings,
  type TeamGameStats,
  type TeamRef,
} from '@courtside/shared';
import { COMPETITIONS, type CompetitionConfig } from '../../config/competitions';
import { DAY, HOUR, MINUTE } from '../../utils/cache';
import { NotFoundError } from '../../utils/errors';
import { fetchJson } from '../../utils/http';
import { euroleagueSeasonCode } from '../../utils/season';
import { limiters } from './providers';
import { cachedSource, competitionRef, displayName, httpsOrNull, inWindow, toInt, toNum, type Sourced, type TimeWindow } from './shared';

/**
 * EuroLeague / EuroCup adapter (public API, no key).
 * - Season schedule + results: api-live.euroleague.net/v2/.../games
 * - Live state per game:       live.euroleague.net/api/Header
 * - Box score / play-by-play:  live.euroleague.net/api/Boxscore, /PlaybyPlay
 * - Standings:                 api-live.euroleague.net/v3/.../rounds/{n}/basicstandings
 */

const API = 'https://api-live.euroleague.net';
const LIVE = 'https://live.euroleague.net/api';

/* ----------------------------- raw types ------------------------------ */

interface ElClub {
  code: string;
  name: string;
  abbreviatedName?: string;
  tvCode?: string;
  images?: { crest?: string };
}
interface ElSide {
  club: ElClub;
  score: number;
  partials?: { partials1?: number; partials2?: number; partials3?: number; partials4?: number; extraPeriods?: Record<string, number> };
}
interface ElGame {
  gameCode: number;
  season: { code: string };
  round: number;
  played: boolean;
  utcDate: string;
  confirmedDate?: boolean;
  confirmedHour?: boolean;
  phaseType?: { code?: string; name?: string };
  local: ElSide;
  road: ElSide;
  audience?: number;
  venue?: { name?: string; address?: string };
  referee1?: { name?: string } | null;
  referee2?: { name?: string } | null;
  referee3?: { name?: string } | null;
  referee4?: { name?: string } | null;
}
interface ElHeader {
  Live?: boolean;
  CodeTeamA?: string;
  ScoreA?: string;
  ScoreB?: string;
  Quarter?: string;
  RemainingPartialTime?: string;
}

/* ------------------------------ helpers ------------------------------- */

export function competitionForCode(letter: string): CompetitionConfig | undefined {
  return COMPETITIONS.find((c) => c.providerKeys.euroleague === letter);
}

const clubRef = (club: ElClub): TeamRef => ({
  id: encodeId('euroleague', 'club', club.code.trim()),
  name: club.name,
  shortName: club.abbreviatedName ?? null,
  abbreviation: club.tvCode ?? club.code.trim(),
  logoUrl: httpsOrNull(club.images?.crest),
});

function partials(side: ElSide): number[] | null {
  const p = side.partials;
  if (!p) return null;
  const regular = [p.partials1, p.partials2, p.partials3, p.partials4];
  if (regular.some((x) => typeof x !== 'number')) return null;
  const ot = Object.values(p.extraPeriods ?? {}).filter((x): x is number => typeof x === 'number' && x > 0);
  return [...(regular as number[]), ...ot];
}

/** A game whose start has passed but which isn't marked played may be live. */
export function mightBeLive(g: Pick<ElGame, 'played' | 'utcDate'>, now = Date.now()): boolean {
  const t = Date.parse(g.utcDate);
  return !g.played && now >= t - 10 * MINUTE && now <= t + 3.5 * HOUR;
}

/**
 * Status from the live Header. Header `Quarter` is the current period
 * number; RemainingPartialTime "00:00" means the period has ended.
 */
export function liveStatusFromHeader(h: ElHeader): { status: GameStatus; period: number | null; clock: string | null } | null {
  if (!h.Live) return null;
  const q = toInt(h.Quarter);
  const ended = (h.RemainingPartialTime ?? '').trim() === '00:00';
  const clock = ended ? null : (h.RemainingPartialTime?.trim() || null);
  if (q === null) return { status: 'live', period: null, clock };
  if (ended && q === 2) return { status: 'halftime', period: q, clock: null };
  if (ended && q < 4) return { status: 'quarter_break', period: q, clock: null };
  return { status: q > 4 ? 'overtime' : 'live', period: q, clock };
}

const periodLabel = (p: number) => (p > 4 ? (p === 5 ? 'OT' : `${p - 4}OT`) : `Q${p}`);

export function normalizeElGame(c: CompetitionConfig, g: ElGame, source: SourceMeta, header?: ElHeader | null, now = Date.now()): Game {
  const start = g.utcDate.endsWith('Z') ? g.utcDate : `${g.utcDate}Z`;
  const live = header ? liveStatusFromHeader(header) : null;
  let status: GameStatus;
  let homeScore: number | null = null;
  let awayScore: number | null = null;
  let statusDetail: string | null = null;

  if (g.played) {
    status = 'finished';
    homeScore = g.local.score;
    awayScore = g.road.score;
  } else if (live) {
    status = live.status;
    // Header team A is the local (home) club.
    const aIsHome = !header?.CodeTeamA || header.CodeTeamA.trim() === g.local.club.code.trim();
    const a = toInt(header?.ScoreA);
    const b = toInt(header?.ScoreB);
    homeScore = aIsHome ? a : b;
    awayScore = aIsHome ? b : a;
  } else if (Date.parse(start) + 3.5 * HOUR < now) {
    status = 'unavailable';
    statusDetail = 'Awaiting result';
  } else {
    status = 'scheduled';
  }

  const done = status === 'finished';
  const period = live?.period ?? (done ? 4 + Math.max(0, (partials(g.local)?.length ?? 4) - 4) : null);
  const team = (side: ElSide, score: number | null, other: number | null): GameTeam => ({
    ...clubRef(side.club),
    score,
    periodScores: done ? partials(side) : null,
    winner: done && score !== null && other !== null ? score > other : null,
    record: null,
  });

  return {
    id: encodeId('euroleague', g.season.code, g.gameCode),
    provider: 'euroleague',
    competition: competitionRef(c),
    season: g.season.code,
    startTime: new Date(start).toISOString(),
    startTimeConfirmed: g.confirmedHour !== false,
    status,
    statusDetail: statusDetail ?? g.phaseType?.name ?? null,
    period: period && status !== 'scheduled' ? period : null,
    periodLabel: period && status !== 'scheduled' ? periodLabel(period) : null,
    clock: live?.clock ?? null,
    home: team(g.local, homeScore, awayScore),
    away: team(g.road, awayScore, homeScore),
    venue: g.venue?.name ? { name: displayName(g.venue.name), city: null } : null,
    detail: { boxScore: status !== 'scheduled', playByPlay: status !== 'scheduled', teamStats: status !== 'scheduled' },
    source,
  };
}

/* ------------------------------ fetching ------------------------------ */

function letter(c: CompetitionConfig): 'E' | 'U' {
  const l = c.providerKeys.euroleague;
  if (l !== 'E' && l !== 'U') throw new Error(`Competition ${c.id} has no EuroLeague code`);
  return l;
}

async function seasonGames(c: CompetitionConfig, seasonCode: string): Promise<Sourced<ElGame[]>> {
  return cachedSource(
    'euroleague',
    `games:${seasonCode}`,
    async () => (await fetchJson<{ data: ElGame[] }>(`${API}/v2/competitions/${letter(c)}/seasons/${seasonCode}/games`, { provider: 'euroleague', limiter: limiters.euroleague })).data,
    (games) => {
      const now = Date.now();
      const active = games.some((g) => Math.abs(Date.parse(g.utcDate) - now) < 6 * HOUR);
      // The list flips `played` shortly after the final whistle.
      return active ? { ttlMs: 2 * MINUTE, staleMs: DAY } : { ttlMs: 30 * MINUTE, staleMs: 7 * DAY };
    },
  );
}

async function liveHeader(seasonCode: string, gameCode: number): Promise<ElHeader | null> {
  const r = await cachedSource(
    'euroleague',
    `header:${seasonCode}:${gameCode}`,
    async () => {
      // Future games return an empty body, which fetchJson rejects; treat as "no header".
      try {
        return await fetchJson<ElHeader>(`${LIVE}/Header?gamecode=${gameCode}&seasoncode=${seasonCode}`, { provider: 'euroleague', limiter: limiters.euroleague, retries: 1 });
      } catch {
        return null;
      }
    },
    { ttlMs: 20_000, staleMs: 2 * MINUTE },
  );
  return r.data;
}

export async function getGames(c: CompetitionConfig, w: TimeWindow): Promise<Sourced<Game[]>> {
  const seasonCode = euroleagueSeasonCode(letter(c), w.from);
  const r = await seasonGames(c, seasonCode);
  const now = Date.now();
  const games = await Promise.all(
    r.data
      .filter((g) => inWindow(g.utcDate.endsWith('Z') ? g.utcDate : `${g.utcDate}Z`, w))
      .map(async (g) => normalizeElGame(c, g, r.source, mightBeLive(g, now) ? await liveHeader(seasonCode, g.gameCode) : null, now)),
  );
  games.sort((a, b) => a.startTime.localeCompare(b.startTime));
  return { data: games, source: r.source };
}

/* ---------------------------- game detail ----------------------------- */

interface ElPlayerStats {
  Player_ID: string;
  IsStarter: number;
  IsPlaying: number;
  Team: string;
  Dorsal: string;
  Player: string;
  Minutes: string | null;
  Points: number;
  FieldGoalsMade2: number;
  FieldGoalsAttempted2: number;
  FieldGoalsMade3: number;
  FieldGoalsAttempted3: number;
  FreeThrowsMade: number;
  FreeThrowsAttempted: number;
  OffensiveRebounds: number;
  DefensiveRebounds: number;
  TotalRebounds: number;
  Assistances: number;
  Steals: number;
  Turnovers: number;
  BlocksFavour: number;
  FoulsCommited: number;
  Plusminus: number | null;
}
interface ElBox {
  Live?: boolean;
  Attendance?: string;
  Stats?: Array<{ Team: string; PlayersStats: ElPlayerStats[]; totr?: Partial<ElPlayerStats> }>;
}
type ElPlay = { NUMBEROFPLAY: number; CODETEAM: string; PLAYER?: string | null; PLAYINFO?: string; MARKERTIME?: string; POINTS_A?: number | null; POINTS_B?: number | null };
type ElPbp = { CodeTeamA?: string; FirstQuarter?: ElPlay[]; SecondQuarter?: ElPlay[]; ThirdQuarter?: ElPlay[]; ForthQuarter?: ElPlay[]; ExtraTime?: ElPlay[] };

const ma = (made: number | undefined, att: number | undefined) =>
  typeof made === 'number' && typeof att === 'number' ? { made, attempted: att } : null;

function playerLine(p: ElPlayerStats): PlayerGameLine {
  const played = p.IsPlaying === 1 || (p.Minutes !== null && p.Minutes !== 'DNP' && p.Minutes !== '');
  const fgm = p.FieldGoalsMade2 + p.FieldGoalsMade3;
  const fga = p.FieldGoalsAttempted2 + p.FieldGoalsAttempted3;
  return {
    player: { id: encodeId('euroleague', 'person', p.Player_ID.trim()), name: displayName(p.Player), headshotUrl: null },
    jersey: p.Dorsal?.trim() || null,
    position: null,
    starter: p.IsStarter === 1,
    didNotPlay: !played,
    dnpReason: null,
    minutes: played ? p.Minutes : null,
    points: played ? p.Points : null,
    rebounds: played ? p.TotalRebounds : null,
    offensiveRebounds: played ? p.OffensiveRebounds : null,
    defensiveRebounds: played ? p.DefensiveRebounds : null,
    assists: played ? p.Assistances : null,
    steals: played ? p.Steals : null,
    blocks: played ? p.BlocksFavour : null,
    turnovers: played ? p.Turnovers : null,
    fouls: played ? p.FoulsCommited : null,
    plusMinus: played ? p.Plusminus : null,
    fieldGoals: played ? ma(fgm, fga) : null,
    threePointers: played ? ma(p.FieldGoalsMade3, p.FieldGoalsAttempted3) : null,
    freeThrows: played ? ma(p.FreeThrowsMade, p.FreeThrowsAttempted) : null,
  };
}

function totals(team: TeamRef, t: Partial<ElPlayerStats> | undefined): TeamGameStats | null {
  if (!t) return null;
  const n = (x: unknown) => (typeof x === 'number' ? x : null);
  return {
    team,
    fieldGoals: ma((t.FieldGoalsMade2 ?? 0) + (t.FieldGoalsMade3 ?? 0), (t.FieldGoalsAttempted2 ?? 0) + (t.FieldGoalsAttempted3 ?? 0)),
    threePointers: ma(t.FieldGoalsMade3, t.FieldGoalsAttempted3),
    freeThrows: ma(t.FreeThrowsMade, t.FreeThrowsAttempted),
    rebounds: n(t.TotalRebounds),
    offensiveRebounds: n(t.OffensiveRebounds),
    defensiveRebounds: n(t.DefensiveRebounds),
    assists: n(t.Assistances),
    steals: n(t.Steals),
    blocks: n(t.BlocksFavour),
    turnovers: n(t.Turnovers),
    fouls: n(t.FoulsCommited),
  };
}

export function normalizeElBox(game: Game, homeCode: string, box: ElBox, source: SourceMeta): Availability<BoxScore> {
  const stats = box.Stats ?? [];
  if (stats.length !== 2 || stats.every((s) => s.PlayersStats.length === 0)) {
    return { available: false, reason: game.status === 'scheduled' ? 'The box score will be available once the game starts.' : 'No box score has been published for this game.' };
  }
  const isHome = (s: (typeof stats)[number]) => (s.PlayersStats[0]?.Team ?? '').trim() === homeCode.trim();
  const homeS = stats.find(isHome) ?? stats[0];
  const awayS = stats.find((s) => s !== homeS) ?? stats[1];
  const home: TeamRef = game.home;
  const away: TeamRef = game.away;
  return {
    available: true,
    source,
    data: {
      home: { team: home, players: homeS.PlayersStats.map(playerLine), totals: totals(home, homeS.totr) },
      away: { team: away, players: awayS.PlayersStats.map(playerLine), totals: totals(away, awayS.totr) },
    },
  };
}

export function normalizeElPbp(game: Game, homeCode: string, pbp: ElPbp, source: SourceMeta): Availability<PlayByPlayEvent[]> {
  const quarters: Array<[number, ElPlay[] | undefined]> = [
    [1, pbp.FirstQuarter], [2, pbp.SecondQuarter], [3, pbp.ThirdQuarter], [4, pbp.ForthQuarter], [5, pbp.ExtraTime],
  ];
  const aIsHome = !pbp.CodeTeamA || pbp.CodeTeamA.trim() === homeCode.trim();
  const events: PlayByPlayEvent[] = [];
  // The feed only sends the scoring team's running total; games start 0–0.
  let a = 0;
  let b = 0;
  for (const [period, plays] of quarters) {
    for (const p of plays ?? []) {
      const scoring = typeof p.POINTS_A === 'number' || typeof p.POINTS_B === 'number';
      if (typeof p.POINTS_A === 'number') a = p.POINTS_A;
      if (typeof p.POINTS_B === 'number') b = p.POINTS_B;
      const who = p.PLAYER ? displayName(p.PLAYER) : null;
      const code = (p.CODETEAM ?? '').trim();
      events.push({
        id: `${period}-${p.NUMBEROFPLAY}`,
        period,
        clock: p.MARKERTIME?.trim() || null,
        text: [p.PLAYINFO, who].filter(Boolean).join(' · '),
        teamId: code ? encodeId('euroleague', 'club', code) : null,
        homeScore: aIsHome ? a : b,
        awayScore: aIsHome ? b : a,
        scoringPlay: scoring,
      });
    }
  }
  if (events.length === 0) {
    return { available: false, reason: game.status === 'scheduled' ? 'Play-by-play starts when the game tips off.' : 'No play-by-play has been published for this game.' };
  }
  return { available: true, source, data: events };
}

/** id scope is the season code, e.g. euroleague:E2026:150 */
export async function getGameDetail(seasonCode: string, gameCodeRaw: string): Promise<GameDetail> {
  const c = competitionForCode(seasonCode.charAt(0));
  const gameCode = Number(gameCodeRaw);
  if (!c || !/^[EU]\d{4}$/.test(seasonCode) || !Number.isInteger(gameCode) || gameCode <= 0) throw new NotFoundError('Game not found');

  const season = await seasonGames(c, seasonCode);
  const raw = season.data.find((g) => g.gameCode === gameCode);
  if (!raw) throw new NotFoundError('Game not found');
  const header = mightBeLive(raw) ? await liveHeader(seasonCode, gameCode) : null;
  const game = normalizeElGame(c, raw, season.source, header);
  const homeCode = raw.local.club.code;

  const refs = [raw.referee1, raw.referee2, raw.referee3, raw.referee4].map((r) => (r?.name ? displayName(r.name) : null)).filter((x): x is string => Boolean(x));
  const info = {
    venue: game.venue,
    attendance: raw.audience && raw.audience > 0 ? raw.audience : null,
    officials: refs.length ? refs : null,
  };

  if (game.status === 'scheduled') {
    return {
      game,
      info,
      boxScore: { available: false, reason: 'The box score will be available once the game starts.' },
      playByPlay: { available: false, reason: 'Play-by-play starts when the game tips off.' },
      highlights: { available: false, reason: 'The free EuroLeague API does not publish highlight links.' },
    };
  }

  const ttl = game.status === 'finished' ? { ttlMs: 12 * HOUR, staleMs: 7 * DAY } : { ttlMs: 20_000, staleMs: 2 * MINUTE };
  const q = `gamecode=${gameCode}&seasoncode=${seasonCode}`;
  const [box, pbp] = await Promise.allSettled([
    cachedSource('euroleague', `box:${seasonCode}:${gameCode}`, () => fetchJson<ElBox>(`${LIVE}/Boxscore?${q}`, { provider: 'euroleague', limiter: limiters.euroleague }), ttl),
    cachedSource('euroleague', `pbp:${seasonCode}:${gameCode}`, () => fetchJson<ElPbp>(`${LIVE}/PlaybyPlay?${q}`, { provider: 'euroleague', limiter: limiters.euroleague }), ttl),
  ]);

  const attendance = box.status === 'fulfilled' ? toInt(box.value.data.Attendance) : null;
  return {
    game,
    info: { ...info, attendance: info.attendance ?? (attendance && attendance > 0 ? attendance : null) },
    boxScore: box.status === 'fulfilled' ? normalizeElBox(game, homeCode, box.value.data, box.value.source) : { available: false, reason: 'The box score could not be loaded right now.' },
    playByPlay: pbp.status === 'fulfilled' ? normalizeElPbp(game, homeCode, pbp.value.data, pbp.value.source) : { available: false, reason: 'Play-by-play could not be loaded right now.' },
    highlights: { available: false, reason: 'The free EuroLeague API does not publish highlight links.' },
  };
}

/* ------------------------------ standings ----------------------------- */

interface ElStandingTeam {
  position: number;
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  winPercentage?: string;
  pointsFor?: number;
  pointsAgainst?: number;
  pointsDifference?: string;
  homeRecord?: string;
  awayRecord?: string;
  lastTenRecord?: string;
  last5Form?: string[];
  club: ElClub;
}

export function normalizeElStandings(c: CompetitionConfig, seasonCode: string, round: number, teams: ElStandingTeam[], source: SourceMeta): Standings {
  return {
    competition: competitionRef(c),
    season: seasonCode,
    kind: 'official',
    source,
    groups: [
      {
        id: `${seasonCode}-r${round}`,
        name: `Regular season · after round ${round}`,
        rows: [...teams]
          .sort((a, b) => a.position - b.position)
          .map((t) => {
            const pct = toNum(t.winPercentage);
            const extra: Record<string, string> = {};
            if (t.homeRecord) extra.Home = t.homeRecord;
            if (t.awayRecord) extra.Away = t.awayRecord;
            if (t.lastTenRecord) extra.L10 = t.lastTenRecord;
            if (t.last5Form?.length) extra.Form = t.last5Form.join('');
            return {
              position: t.position,
              team: clubRef(t.club),
              gamesPlayed: t.gamesPlayed,
              wins: t.gamesWon,
              losses: t.gamesLost,
              winPct: pct === null ? null : pct / 100,
              pointsFor: t.pointsFor ?? null,
              pointsAgainst: t.pointsAgainst ?? null,
              pointDifferential: toNum(t.pointsDifference),
              gamesBehind: null, // not used in European competition tables
              streak: null,
              extra,
            };
          }),
      },
    ],
  };
}

export async function getStandings(c: CompetitionConfig): Promise<Standings> {
  const seasonCode = euroleagueSeasonCode(letter(c));
  const season = await seasonGames(c, seasonCode);
  const rounds = season.data.filter((g) => g.played && (g.phaseType?.code ?? 'RS') === 'RS').map((g) => g.round);
  if (rounds.length === 0) throw new NotFoundError(`No ${c.name} games have been played yet this season`);
  const round = Math.max(...rounds);
  const r = await cachedSource(
    'euroleague',
    `standings:${seasonCode}:${round}`,
    async () => (await fetchJson<{ teams: ElStandingTeam[] }>(`${API}/v3/competitions/${letter(c)}/seasons/${seasonCode}/rounds/${round}/basicstandings`, { provider: 'euroleague', limiter: limiters.euroleague })).teams,
    { ttlMs: 30 * MINUTE, staleMs: 7 * DAY },
  );
  return normalizeElStandings(c, seasonCode, round, r.data, r.source);
}

/** Every game of the current season (normalized; live header checked where relevant). */
export async function getSeasonGames(c: CompetitionConfig): Promise<Sourced<Game[]>> {
  const seasonCode = euroleagueSeasonCode(letter(c));
  const r = await seasonGames(c, seasonCode);
  const now = Date.now();
  const games = await Promise.all(r.data.map(async (g) => normalizeElGame(c, g, r.source, mightBeLive(g, now) ? await liveHeader(seasonCode, g.gameCode) : null, now)));
  games.sort((a, b) => a.startTime.localeCompare(b.startTime));
  return { data: games, source: r.source };
}
