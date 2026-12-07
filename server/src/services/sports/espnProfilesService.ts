import {
  encodeId,
  type Game,
  type PlayerCareerStint,
  type PlayerGameLine,
  type PlayerGameLogEntry,
  type PlayerProfile,
  type PlayerSeasonAverages,
  type RosterEntry,
  type SourceMeta,
  type TeamProfile,
  type TeamRef,
  type TeamSeasonStats,
} from '@courtside/shared';
import type { CompetitionConfig } from '../../config/competitions';
import { DAY, HOUR, MINUTE } from '../../utils/cache';
import { NotFoundError } from '../../utils/errors';
import { fetchJson } from '../../utils/http';
import { normalizeEspnGame } from './espnService';
import { limiters } from './providers';
import { cachedSource, competitionRef, httpsOrNull, madeAttempted, toInt, toNum, type Sourced } from './shared';

/**
 * ESPN team and athlete profiles (unofficial endpoints, behind ENABLE_ESPN).
 * Shapes verified against test/fixtures/espn-{team,roster,team-*,athlete*}.json.
 */

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball';
const COMMON = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball';

const slugOf = (c: CompetitionConfig) => {
  const s = c.providerKeys.espn;
  if (!s) throw new NotFoundError(`${c.name} profiles are not available`);
  return s;
};
const validId = (id: string) => /^\d{1,12}$/.test(id);

function get<T>(key: string, url: string, ttlMs: number): Promise<Sourced<T>> {
  return cachedSource('espn', key, () => fetchJson<T>(url, { provider: 'espn', limiter: limiters.espn }), { ttlMs, staleMs: 7 * DAY });
}

interface EspnTeamLite {
  id: string;
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  abbreviation?: string;
  location?: string;
  color?: string;
  logos?: Array<{ href?: string }>;
  logo?: string;
}

export function espnTeamRef(c: CompetitionConfig, t: EspnTeamLite): TeamRef {
  return {
    id: encodeId('espn', c.id, t.id),
    name: t.displayName ?? t.name ?? 'Unknown team',
    shortName: t.shortDisplayName ?? t.name ?? null,
    abbreviation: t.abbreviation ?? null,
    logoUrl: httpsOrNull(t.logo ?? t.logos?.[0]?.href),
  };
}

/* -------------------------------- team -------------------------------- */

interface EspnTeamResponse {
  team: EspnTeamLite & {
    standingSummary?: string;
    record?: { items?: Array<{ type?: string; summary?: string }> };
    franchise?: { venue?: { fullName?: string; address?: { city?: string; state?: string } } };
  };
}
interface EspnStatCategory {
  name: string;
  stats: Array<{ name: string; value?: number; displayValue?: string }>;
}
interface EspnTeamStats {
  season?: { displayName?: string };
  results?: { stats?: { categories?: EspnStatCategory[] } };
}

export function normalizeTeamStats(raw: EspnTeamStats): TeamSeasonStats | null {
  const cats = raw.results?.stats?.categories ?? [];
  const find = (n: string) => {
    for (const c of cats) {
      const s = c.stats.find((x) => x.name === n);
      if (s) return toNum(s.value);
    }
    return null;
  };
  const gp = find('gamesPlayed');
  if (gp === null || gp === 0) return null;
  return {
    season: raw.season?.displayName ?? null,
    gamesPlayed: gp,
    pointsPerGame: find('avgPoints'),
    pointsAllowedPerGame: null, // not in this payload; shown from standings when available
    reboundsPerGame: find('avgRebounds'),
    assistsPerGame: find('avgAssists'),
    stealsPerGame: find('avgSteals'),
    blocksPerGame: find('avgBlocks'),
    turnoversPerGame: find('avgTurnovers'),
    fieldGoalPct: find('fieldGoalPct'),
    threePointPct: find('threePointFieldGoalPct') ?? find('threePointPct'),
    freeThrowPct: find('freeThrowPct'),
  };
}

export function normalizeTeam(c: CompetitionConfig, raw: EspnTeamResponse, stats: Sourced<EspnTeamStats> | null, source: SourceMeta): TeamProfile {
  const t = raw.team;
  if (!t?.id) throw new NotFoundError('Team not found');
  const venue = t.franchise?.venue;
  const s = stats ? normalizeTeamStats(stats.data) : null;
  return {
    team: {
      ...espnTeamRef(c, t),
      location: t.location ?? null,
      competition: competitionRef(c),
      foundedYear: null, // ESPN does not publish this
      venue: venue?.fullName ? [venue.fullName, venue.address?.city].filter(Boolean).join(', ') : null,
      primaryColor: t.color && /^[0-9a-f]{6}$/i.test(t.color) ? `#${t.color}` : null,
      description: null,
      source,
    },
    record: t.record?.items?.find((i) => i.type === 'total')?.summary ?? null,
    standingSummary: t.standingSummary ?? null,
    stats: s && stats ? { available: true, data: s, source: stats.source } : { available: false, reason: 'Season team statistics are not published yet.' },
  };
}

export async function getTeam(c: CompetitionConfig, teamId: string): Promise<TeamProfile> {
  if (!validId(teamId)) throw new NotFoundError('Team not found');
  const slug = slugOf(c);
  const [team, stats] = await Promise.all([
    get<EspnTeamResponse>(`team:${slug}:${teamId}`, `${SITE}/${slug}/teams/${teamId}`, 6 * HOUR),
    get<EspnTeamStats>(`teamstats:${slug}:${teamId}`, `${SITE}/${slug}/teams/${teamId}/statistics`, HOUR).catch(() => null),
  ]);
  return normalizeTeam(c, team.data, stats, team.source);
}

/* ------------------------------- roster ------------------------------- */

interface EspnRosterAthlete {
  id: string;
  displayName?: string;
  headshot?: { href?: string };
  jersey?: string;
  position?: { abbreviation?: string };
  displayHeight?: string;
  displayWeight?: string;
  age?: number;
  birthPlace?: { country?: string };
  college?: { name?: string };
}
interface EspnRoster {
  athletes?: EspnRosterAthlete[] | Array<{ items?: EspnRosterAthlete[] }>;
}

export function normalizeRoster(c: CompetitionConfig, raw: EspnRoster): RosterEntry[] {
  // NBA returns a flat list; some college rosters are grouped by position.
  const flat: EspnRosterAthlete[] = (raw.athletes ?? []).flatMap((a) => ('items' in a && Array.isArray(a.items) ? a.items : [a as EspnRosterAthlete]));
  return flat
    .filter((a) => a.id)
    .map((a) => ({
      player: { id: encodeId('espn', c.id, a.id), name: a.displayName ?? 'Unknown', headshotUrl: httpsOrNull(a.headshot?.href) },
      jersey: a.jersey ?? null,
      position: a.position?.abbreviation ?? null,
      height: a.displayHeight ?? null,
      weight: a.displayWeight ?? null,
      age: typeof a.age === 'number' ? a.age : null,
      nationality: a.birthPlace?.country ?? null,
      background: a.college?.name ?? null,
    }))
    .sort((x, y) => (toInt(x.jersey) ?? 999) - (toInt(y.jersey) ?? 999));
}

export async function getRoster(c: CompetitionConfig, teamId: string): Promise<Sourced<RosterEntry[]>> {
  if (!validId(teamId)) throw new NotFoundError('Team not found');
  const slug = slugOf(c);
  const r = await get<EspnRoster>(`roster:${slug}:${teamId}`, `${SITE}/${slug}/teams/${teamId}/roster`, 6 * HOUR);
  return { data: normalizeRoster(c, r.data), source: r.source };
}

/* ------------------------------ schedule ------------------------------ */

interface EspnScheduleEvent {
  id: string;
  date: string;
  season?: { year?: number };
  competitions: Array<Parameters<typeof normalizeEspnGame>[2]>;
}

export function normalizeTeamSchedule(c: CompetitionConfig, raw: { events?: EspnScheduleEvent[] }, source: SourceMeta): Game[] {
  return (raw.events ?? [])
    .filter((e) => e.competitions?.[0]?.competitors?.length === 2)
    .map((e) => normalizeEspnGame(c, e, e.competitions[0], e.competitions[0].status, source))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export async function getTeamGames(c: CompetitionConfig, teamId: string): Promise<Sourced<Game[]>> {
  if (!validId(teamId)) throw new NotFoundError('Team not found');
  const slug = slugOf(c);
  const r = await cachedSource(
    'espn',
    `teamschedule:${slug}:${teamId}`,
    () => fetchJson<{ events?: EspnScheduleEvent[] }>(`${SITE}/${slug}/teams/${teamId}/schedule`, { provider: 'espn', limiter: limiters.espn }),
    (raw) => {
      const now = Date.now();
      const near = (raw.events ?? []).some((e) => Math.abs(Date.parse(e.date) - now) < 4 * HOUR);
      return near ? { ttlMs: 2 * MINUTE, staleMs: DAY } : { ttlMs: HOUR, staleMs: 7 * DAY };
    },
  );
  return { data: normalizeTeamSchedule(c, r.data, r.source), source: r.source };
}

/* ------------------------------- player ------------------------------- */

interface EspnAthlete {
  athlete?: {
    id: string;
    firstName?: string;
    lastName?: string;
    displayName?: string;
    headshot?: { href?: string };
    displayJersey?: string;
    jersey?: string;
    position?: { abbreviation?: string; displayName?: string };
    team?: EspnTeamLite;
    displayHeight?: string;
    displayWeight?: string;
    age?: number;
    displayBirthPlace?: string;
    college?: { name?: string };
    displayDraft?: string | null;
    displayExperience?: string;
  };
}
interface EspnAthleteStats {
  teams?: Record<string, EspnTeamLite>;
  categories?: Array<{ name: string; names?: string[]; statistics?: Array<{ teamId?: string; season?: { displayName?: string }; stats?: string[] }> }>;
}

export function normalizeSeasonAverages(c: CompetitionConfig, raw: EspnAthleteStats): PlayerSeasonAverages[] {
  const cat = raw.categories?.find((x) => x.name === 'averages');
  if (!cat?.names || !cat.statistics?.length) return [];
  const teams = new Map(Object.values(raw.teams ?? {}).map((t) => [t.id, t]));
  const idx = (n: string) => cat.names!.indexOf(n);
  const val = (row: string[] | undefined, n: string) => (idx(n) >= 0 ? toNum(row?.[idx(n)]) : null);
  return cat.statistics.map((row) => {
    const t = row.teamId ? teams.get(row.teamId) : undefined;
    return {
      season: row.season?.displayName ?? 'Unknown season',
      competition: competitionRef(c),
      team: t ? espnTeamRef(c, t) : null,
      gamesPlayed: val(row.stats, 'gamesPlayed'),
      minutes: val(row.stats, 'avgMinutes'),
      points: val(row.stats, 'avgPoints'),
      rebounds: val(row.stats, 'avgRebounds'),
      assists: val(row.stats, 'avgAssists'),
      steals: val(row.stats, 'avgSteals'),
      blocks: val(row.stats, 'avgBlocks'),
      turnovers: val(row.stats, 'avgTurnovers'),
      fieldGoalPct: val(row.stats, 'fieldGoalPct'),
      threePointPct: val(row.stats, 'threePointFieldGoalPct'),
      freeThrowPct: val(row.stats, 'freeThrowPct'),
    };
  });
}

/** Consecutive seasons with the same team collapse into one stint. */
export function careerFromSeasons(seasons: PlayerSeasonAverages[]): PlayerCareerStint[] {
  const out: PlayerCareerStint[] = [];
  for (const s of seasons) {
    if (!s.team) continue;
    const last = out[out.length - 1];
    if (last && last.team.id === s.team.id) last.to = s.season;
    else out.push({ team: s.team, from: s.season, to: s.season });
  }
  return out;
}

export function normalizeAthlete(c: CompetitionConfig, raw: EspnAthlete, stats: Sourced<EspnAthleteStats> | null, source: SourceMeta): PlayerProfile {
  const a = raw.athlete;
  if (!a?.id) throw new NotFoundError('Player not found');
  const seasons = stats ? normalizeSeasonAverages(c, stats.data) : [];
  const birth = a.displayBirthPlace ?? null;
  return {
    player: {
      id: encodeId('espn', c.id, a.id),
      name: a.displayName ?? [a.firstName, a.lastName].filter(Boolean).join(' '),
      headshotUrl: httpsOrNull(a.headshot?.href),
      firstName: a.firstName ?? null,
      lastName: a.lastName ?? null,
      team: a.team?.id ? espnTeamRef(c, a.team) : null,
      jersey: a.jersey ?? a.displayJersey?.replace('#', '') ?? null,
      position: a.position?.displayName ?? a.position?.abbreviation ?? null,
      height: a.displayHeight ?? null,
      weight: a.displayWeight ?? null,
      dateOfBirth: null, // ESPN's display DOB is locale-formatted and ambiguous; age is exact
      age: typeof a.age === 'number' ? a.age : null,
      nationality: null,
      birthPlace: birth,
      biography: null,
      source,
    },
    competition: competitionRef(c),
    draft: a.displayDraft ?? null,
    experience: a.displayExperience ?? null,
    college: a.college?.name ?? null,
    seasonAverages: seasons.length && stats ? { available: true, data: seasons, source: stats.source } : { available: false, reason: 'No season statistics have been published for this player.' },
    career: seasons.length && stats ? { available: true, data: careerFromSeasons(seasons), source: stats.source } : { available: false, reason: 'Career history is not available for this player.' },
  };
}

export async function getPlayer(c: CompetitionConfig, athleteId: string): Promise<PlayerProfile> {
  if (!validId(athleteId)) throw new NotFoundError('Player not found');
  const slug = slugOf(c);
  const [bio, stats] = await Promise.all([
    get<EspnAthlete>(`athlete:${slug}:${athleteId}`, `${COMMON}/${slug}/athletes/${athleteId}`, 6 * HOUR),
    get<EspnAthleteStats>(`athletestats:${slug}:${athleteId}`, `${COMMON}/${slug}/athletes/${athleteId}/stats`, HOUR).catch(() => null),
  ]);
  return normalizeAthlete(c, bio.data, stats, bio.source);
}

/* ------------------------------ game log ------------------------------ */

interface EspnGameLog {
  names?: string[];
  events?: Record<string, {
    id: string;
    gameDate?: string;
    atVs?: string;
    gameResult?: string;
    score?: string;
    opponent?: EspnTeamLite;
  }>;
  seasonTypes?: Array<{ displayName?: string; categories?: Array<{ type?: string; events?: Array<{ eventId: string; stats?: string[] }> }> }>;
}

export function normalizeGameLog(c: CompetitionConfig, playerName: string, playerId: string, raw: EspnGameLog): PlayerGameLogEntry[] {
  const names = raw.names ?? [];
  const at = (stats: string[] | undefined, n: string) => {
    const i = names.indexOf(n);
    return i >= 0 ? (stats?.[i] ?? null) : null;
  };
  // Regular season + postseason only (skip preseason).
  const rows = (raw.seasonTypes ?? [])
    .filter((st) => !/preseason/i.test(st.displayName ?? ''))
    .flatMap((st) => (st.categories ?? []).filter((cat) => cat.type === 'event').flatMap((cat) => cat.events ?? []));
  const out: PlayerGameLogEntry[] = [];
  for (const r of rows) {
    const ev = raw.events?.[r.eventId];
    if (!ev?.opponent?.id || !ev.gameDate) continue;
    const s = r.stats;
    const line: PlayerGameLine = {
      player: { id: encodeId('espn', c.id, playerId), name: playerName, headshotUrl: null },
      jersey: null,
      position: null,
      starter: null,
      didNotPlay: false,
      dnpReason: null,
      minutes: at(s, 'minutes'),
      points: toInt(at(s, 'points')),
      rebounds: toInt(at(s, 'totalRebounds')),
      offensiveRebounds: null,
      defensiveRebounds: null,
      assists: toInt(at(s, 'assists')),
      steals: toInt(at(s, 'steals')),
      blocks: toInt(at(s, 'blocks')),
      turnovers: toInt(at(s, 'turnovers')),
      fouls: toInt(at(s, 'fouls')),
      plusMinus: null,
      fieldGoals: madeAttempted(at(s, 'fieldGoalsMade-fieldGoalsAttempted')),
      threePointers: madeAttempted(at(s, 'threePointFieldGoalsMade-threePointFieldGoalsAttempted')),
      freeThrows: madeAttempted(at(s, 'freeThrowsMade-freeThrowsAttempted')),
    };
    out.push({
      gameId: encodeId('espn', c.id, ev.id),
      date: new Date(ev.gameDate).toISOString(),
      opponent: espnTeamRef(c, ev.opponent),
      homeAway: ev.atVs === '@' ? 'away' : 'home',
      result: ev.gameResult === 'W' || ev.gameResult === 'L' ? ev.gameResult : null,
      score: ev.score ?? null,
      line,
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getGameLog(c: CompetitionConfig, athleteId: string): Promise<Sourced<PlayerGameLogEntry[]>> {
  if (!validId(athleteId)) throw new NotFoundError('Player not found');
  const slug = slugOf(c);
  const [bio, log] = await Promise.all([
    get<EspnAthlete>(`athlete:${slug}:${athleteId}`, `${COMMON}/${slug}/athletes/${athleteId}`, 6 * HOUR),
    get<EspnGameLog>(`gamelog:${slug}:${athleteId}`, `${COMMON}/${slug}/athletes/${athleteId}/gamelog`, 30 * MINUTE),
  ]);
  return { data: normalizeGameLog(c, bio.data.athlete?.displayName ?? 'Player', athleteId, log.data), source: log.source };
}
