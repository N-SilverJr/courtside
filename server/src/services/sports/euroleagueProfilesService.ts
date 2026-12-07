import {
  encodeId,
  type Game,
  type PlayerProfile,
  type PlayerSeasonAverages,
  type RosterEntry,
  type SourceMeta,
  type TeamProfile,
  type TeamSeasonStats,
} from '@courtside/shared';
import { COMPETITIONS, type CompetitionConfig } from '../../config/competitions';
import { DAY, HOUR } from '../../utils/cache';
import { NotFoundError } from '../../utils/errors';
import { fetchJson } from '../../utils/http';
import { euroleagueSeasonCode } from '../../utils/season';
import { getSeasonGames, getStandings as getElStandings } from './euroleagueService';
import { limiters } from './providers';
import { cachedSource, competitionRef, displayName, httpsOrNull, type Sourced } from './shared';

/**
 * EuroLeague / EuroCup club and player profiles (public API).
 * - Clubs:   v2/competitions/{L}/seasons/{S}/clubs[/{code}[/people]]
 * - Stats:   v3/competitions/{L}/statistics/{players|teams}/traditional (per game, one call per season)
 * There is no per-player game log in the public API.
 */

const API = 'https://api-live.euroleague.net';
const LETTERS = ['E', 'U'] as const;
type Letter = (typeof LETTERS)[number];

const compFor = (l: Letter) => COMPETITIONS.find((c) => c.providerKeys.euroleague === l)!;
const validCode = (code: string) => /^[A-Z0-9]{2,6}$/.test(code);

function get<T>(key: string, path: string, ttlMs: number): Promise<Sourced<T>> {
  return cachedSource('euroleague', key, () => fetchJson<T>(`${API}/${path}`, { provider: 'euroleague', limiter: limiters.euroleague }), { ttlMs, staleMs: 7 * DAY });
}

interface ElClubFull {
  code: string;
  name: string;
  abbreviatedName?: string;
  tvCode?: string;
  images?: { crest?: string };
  city?: string;
  country?: { name?: string };
  website?: string;
}

async function clubs(l: Letter, season: string) {
  return get<{ data: ElClubFull[] }>(`clubs:${season}`, `v2/competitions/${l}/seasons/${season}/clubs`, DAY);
}

/** Find which competition (EuroLeague or EuroCup) a club plays in this season. */
async function locateClub(code: string): Promise<{ letter: Letter; season: string; club: ElClubFull; source: SourceMeta } | null> {
  for (const l of LETTERS) {
    const season = euroleagueSeasonCode(l);
    const r = await clubs(l, season).catch(() => null);
    const club = r?.data.data.find((c) => c.code === code);
    if (club && r) return { letter: l, season, club, source: r.source };
  }
  return null;
}

/* -------------------------------- team -------------------------------- */

interface ElTeamStatsRow {
  team: { code: string };
  gamesPlayed?: number;
  pointsScored?: number;
  twoPointersMade?: number;
  twoPointersAttempted?: number;
  threePointersMade?: number;
  threePointersAttempted?: number;
  threePointersPercentage?: string;
  freeThrowsMade?: number;
  freeThrowsAttempted?: number;
  freeThrowsPercentage?: string;
  totalRebounds?: number;
  assists?: number;
  steals?: number;
  blocks?: number;
  turnovers?: number;
}

const ratioPct = (made: number | undefined, att: number | undefined) =>
  typeof made === 'number' && typeof att === 'number' && att > 0 ? Math.round((made / att) * 1000) / 10 : null;

export function normalizeElTeamStats(row: ElTeamStatsRow, season: string): TeamSeasonStats {
  const fgm = (row.twoPointersMade ?? 0) + (row.threePointersMade ?? 0);
  const fga = (row.twoPointersAttempted ?? 0) + (row.threePointersAttempted ?? 0);
  return {
    season,
    gamesPlayed: row.gamesPlayed ?? null,
    pointsPerGame: row.pointsScored ?? null,
    pointsAllowedPerGame: null,
    reboundsPerGame: row.totalRebounds ?? null,
    assistsPerGame: row.assists ?? null,
    stealsPerGame: row.steals ?? null,
    blocksPerGame: row.blocks ?? null,
    turnoversPerGame: row.turnovers ?? null,
    // Averages cover the same games, so made/attempted ratios equal season ratios.
    fieldGoalPct: ratioPct(fgm, fga),
    threePointPct: ratioPct(row.threePointersMade, row.threePointersAttempted),
    freeThrowPct: ratioPct(row.freeThrowsMade, row.freeThrowsAttempted),
  };
}

export async function getTeam(code: string): Promise<TeamProfile> {
  if (!validCode(code)) throw new NotFoundError('Team not found');
  const loc = await locateClub(code);
  if (!loc) throw new NotFoundError('Team not found in this season’s EuroLeague or EuroCup');
  const c = compFor(loc.letter);
  const [games, standings, stats] = await Promise.all([
    getSeasonGames(c).catch(() => null),
    getElStandings(c).catch(() => null),
    get<{ teams: ElTeamStatsRow[] }>(`teamstats:${loc.season}`, `v3/competitions/${loc.letter}/statistics/teams/traditional?seasonMode=Single&seasonCode=${loc.season}&statisticMode=PerGame&limit=100`, 6 * HOUR).catch(() => null),
  ]);
  const home = games?.data.find((g) => g.home.id === encodeId('euroleague', 'club', code) && g.venue);
  const row = standings?.groups.flatMap((g) => g.rows).find((r) => r.team.id === encodeId('euroleague', 'club', code));
  const statRow = stats?.data.teams.find((t) => t.team.code === code);
  const club = loc.club;
  const city = club.city ? displayName(club.city) : null;
  return {
    team: {
      id: encodeId('euroleague', 'club', code),
      name: club.name,
      shortName: club.abbreviatedName ?? null,
      abbreviation: club.tvCode ?? code,
      logoUrl: httpsOrNull(club.images?.crest),
      location: [city, club.country?.name].filter(Boolean).join(', ') || null,
      competition: competitionRef(c),
      foundedYear: null,
      venue: home?.venue?.name ?? null,
      primaryColor: null,
      description: null,
      source: loc.source,
    },
    record: row && row.wins !== null && row.losses !== null ? `${row.wins}-${row.losses}` : null,
    standingSummary: row ? `${ordinal(row.position)} in ${c.name}` : null,
    stats: statRow && stats ? { available: true, data: normalizeElTeamStats(statRow, loc.season), source: stats.source } : { available: false, reason: 'Season team statistics are not published yet.' },
  };
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/* ------------------------------- roster ------------------------------- */

interface ElPerson {
  type: string;
  active?: boolean;
  endDate?: string | null;
  dorsal?: string | null;
  positionName?: string | null;
  images?: { headshot?: string; action?: string };
  person: {
    code: string;
    name: string;
    height?: number | null;
    weight?: number | null;
    birthDate?: string | null;
    country?: { name?: string } | null;
    images?: { headshot?: string };
  };
}

const ageFrom = (iso: string | null | undefined, now = Date.now()) => {
  if (!iso) return null;
  const b = new Date(iso);
  if (Number.isNaN(b.getTime())) return null;
  const n = new Date(now);
  let age = n.getUTCFullYear() - b.getUTCFullYear();
  if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate())) age--;
  return age;
};

/** Current players only: the feed also lists staff and players who have left. */
export function normalizeElRoster(people: ElPerson[], now = Date.now()): RosterEntry[] {
  return people
    .filter((p) => p.type === 'J' && (!p.endDate || Date.parse(p.endDate) > now))
    .map((p) => ({
      player: {
        id: encodeId('euroleague', 'person', `P${p.person.code}`),
        name: displayName(p.person.name),
        headshotUrl: httpsOrNull(p.images?.headshot ?? p.person.images?.headshot),
      },
      jersey: p.dorsal?.trim() || null,
      position: p.positionName ?? null,
      height: p.person.height ? `${p.person.height} cm` : null,
      weight: p.person.weight ? `${p.person.weight} kg` : null,
      age: ageFrom(p.person.birthDate, now),
      nationality: p.person.country?.name ?? null,
      background: null,
    }))
    .sort((a, b) => (Number(a.jersey) || 999) - (Number(b.jersey) || 999));
}

async function clubPeople(letter: Letter, season: string, code: string) {
  return get<ElPerson[]>(`people:${season}:${code}`, `v2/competitions/${letter}/seasons/${season}/clubs/${code}/people`, 6 * HOUR);
}

export async function getRoster(code: string): Promise<Sourced<RosterEntry[]>> {
  if (!validCode(code)) throw new NotFoundError('Team not found');
  const loc = await locateClub(code);
  if (!loc) throw new NotFoundError('Team not found');
  const r = await clubPeople(loc.letter, loc.season, code);
  return { data: normalizeElRoster(r.data), source: r.source };
}

export async function getTeamGames(code: string): Promise<Sourced<Game[]>> {
  if (!validCode(code)) throw new NotFoundError('Team not found');
  const loc = await locateClub(code);
  if (!loc) throw new NotFoundError('Team not found');
  const id = encodeId('euroleague', 'club', code);
  const r = await getSeasonGames(compFor(loc.letter));
  return { data: r.data.filter((g) => g.home.id === id || g.away.id === id), source: r.source };
}

/* ------------------------------- player ------------------------------- */

interface ElPlayerStatsRow {
  player: { code: string; name: string; age?: number; imageUrl?: string; team?: { code: string; name: string; imageUrl?: string } };
  gamesPlayed?: number;
  minutesPlayed?: number;
  pointsScored?: number;
  twoPointersMade?: number;
  twoPointersAttempted?: number;
  threePointersMade?: number;
  threePointersAttempted?: number;
  freeThrowsMade?: number;
  freeThrowsAttempted?: number;
  totalRebounds?: number;
  assists?: number;
  steals?: number;
  blocks?: number;
  turnovers?: number;
}

export function normalizeElPlayerSeason(c: CompetitionConfig, season: string, r: ElPlayerStatsRow): PlayerSeasonAverages {
  const team = r.player.team;
  return {
    season,
    competition: competitionRef(c),
    team: team ? { id: encodeId('euroleague', 'club', team.code), name: team.name, shortName: null, abbreviation: team.code, logoUrl: httpsOrNull(team.imageUrl) } : null,
    gamesPlayed: r.gamesPlayed ?? null,
    minutes: typeof r.minutesPlayed === 'number' ? Math.round(r.minutesPlayed * 10) / 10 : null,
    points: r.pointsScored ?? null,
    rebounds: r.totalRebounds ?? null,
    assists: r.assists ?? null,
    steals: r.steals ?? null,
    blocks: r.blocks ?? null,
    turnovers: r.turnovers ?? null,
    // Percentages from per-game made/attempted (the feed reports "0%" for zero attempts).
    fieldGoalPct: ratioPct((r.twoPointersMade ?? 0) + (r.threePointersMade ?? 0), (r.twoPointersAttempted ?? 0) + (r.threePointersAttempted ?? 0)),
    threePointPct: ratioPct(r.threePointersMade, r.threePointersAttempted),
    freeThrowPct: ratioPct(r.freeThrowsMade, r.freeThrowsAttempted),
  };
}

async function playerStats(l: Letter, season: string) {
  return get<{ players: ElPlayerStatsRow[] }>(
    `playerstats:${season}`,
    `v3/competitions/${l}/statistics/players/traditional?seasonMode=Single&seasonCode=${season}&statisticMode=PerGame&limit=500`,
    6 * HOUR,
  );
}

/** Box-score ids are "P009048"; the people API uses "009048". */
export const personCode = (id: string) => id.replace(/^P/, '');

export async function getPlayer(rawId: string): Promise<PlayerProfile> {
  const code = personCode(rawId);
  if (!/^\d{3,8}$/.test(code)) throw new NotFoundError('Player not found');
  for (const l of LETTERS) {
    const season = euroleagueSeasonCode(l);
    const stats = await playerStats(l, season).catch(() => null);
    const row = stats?.data.players.find((p) => p.player.code === code);
    if (!row || !stats) continue;
    const c = compFor(l);
    const teamCode = row.player.team?.code;
    const people = teamCode ? await clubPeople(l, season, teamCode).catch(() => null) : null;
    const entry = people?.data.find((p) => p.person.code === code);
    const seasonRow = normalizeElPlayerSeason(c, season, row);
    return {
      player: {
        id: encodeId('euroleague', 'person', `P${code}`),
        name: displayName(row.player.name),
        headshotUrl: httpsOrNull(row.player.imageUrl ?? entry?.images?.headshot),
        firstName: null,
        lastName: null,
        team: seasonRow.team,
        jersey: entry?.dorsal?.trim() || null,
        position: entry?.positionName ?? null,
        height: entry?.person.height ? `${entry.person.height} cm` : null,
        weight: entry?.person.weight ? `${entry.person.weight} kg` : null,
        dateOfBirth: entry?.person.birthDate ? entry.person.birthDate.slice(0, 10) : null,
        age: row.player.age ?? ageFrom(entry?.person.birthDate),
        nationality: entry?.person.country?.name ?? null,
        birthPlace: null,
        biography: null,
        source: stats.source,
      },
      competition: competitionRef(c),
      draft: null,
      experience: null,
      college: null,
      seasonAverages: { available: true, data: [seasonRow], source: stats.source },
      career: { available: false, reason: 'Career history is not available from the free EuroLeague API.' },
    };
  }
  // Not in the stats feed (it only lists players who have played): find them on a roster.
  for (const l of LETTERS) {
    const season = euroleagueSeasonCode(l);
    const list = await clubs(l, season).catch(() => null);
    for (const club of list?.data.data ?? []) {
      const people = await clubPeople(l, season, club.code).catch(() => null);
      const entry = people?.data.find((p) => p.type === 'J' && p.person.code === code);
      if (!entry || !people) continue;
      const c = compFor(l);
      return {
        player: {
          id: encodeId('euroleague', 'person', `P${code}`),
          name: displayName(entry.person.name),
          headshotUrl: httpsOrNull(entry.images?.headshot ?? entry.person.images?.headshot),
          firstName: null,
          lastName: null,
          team: { id: encodeId('euroleague', 'club', club.code), name: club.name, shortName: club.abbreviatedName ?? null, abbreviation: club.tvCode ?? club.code, logoUrl: httpsOrNull(club.images?.crest) },
          jersey: entry.dorsal?.trim() || null,
          position: entry.positionName ?? null,
          height: entry.person.height ? `${entry.person.height} cm` : null,
          weight: entry.person.weight ? `${entry.person.weight} kg` : null,
          dateOfBirth: entry.person.birthDate ? entry.person.birthDate.slice(0, 10) : null,
          age: ageFrom(entry.person.birthDate),
          nationality: entry.person.country?.name ?? null,
          birthPlace: null,
          biography: null,
          source: people.source,
        },
        competition: competitionRef(c),
        draft: null,
        experience: null,
        college: null,
        seasonAverages: { available: false, reason: `No ${c.name} statistics have been recorded for this player this season.` },
        career: { available: false, reason: 'Career history is not available from the free EuroLeague API.' },
      };
    }
  }
  throw new NotFoundError('Player not found in this season’s EuroLeague or EuroCup');
}

export const GAME_LOG_UNAVAILABLE = 'The free EuroLeague API does not publish per-player game logs.';
