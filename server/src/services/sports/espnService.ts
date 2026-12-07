import {
  encodeId,
  type Availability,
  type BoxScore,
  type Game,
  type GameDetail,
  type GameStatus,
  type GameTeam,
  type Highlight,
  type PlayByPlayEvent,
  type PlayerGameLine,
  type SourceMeta,
  type Standings,
  type StandingsRow,
  type TeamGameStats,
  type TeamRef,
} from '@courtside/shared';
import type { CompetitionConfig } from '../../config/competitions';
import { DAY, HOUR, MINUTE } from '../../utils/cache';
import { NotFoundError } from '../../utils/errors';
import { fetchJson } from '../../utils/http';
import { limiters } from './providers';
import {
  cachedSource,
  competitionRef,
  gamesCachePolicy,
  httpsOrNull,
  inWindow,
  madeAttempted,
  toInt,
  toNum,
  type Sourced,
  type TimeWindow,
} from './shared';

/**
 * ESPN public JSON adapter (unofficial, behind ENABLE_ESPN).
 * Verified payload shapes: see test/fixtures/espn-*.json.
 */

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball';
const CORE = 'https://site.api.espn.com/apis/v2/sports/basketball';

/* ----------------------------- raw types ------------------------------ */

interface EspnStatus {
  clock?: number;
  displayClock?: string;
  period?: number;
  type?: { name?: string; state?: 'pre' | 'in' | 'post'; detail?: string; shortDetail?: string; completed?: boolean };
}
interface EspnTeam {
  id: string;
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  abbreviation?: string;
  location?: string;
  logo?: string;
  logos?: Array<{ href: string }>;
}
interface EspnCompetitor {
  id: string;
  homeAway: 'home' | 'away';
  winner?: boolean;
  team: EspnTeam;
  score?: string | { value?: number; displayValue?: string };
  linescores?: Array<{ value?: number; displayValue?: string }>;
  records?: Array<{ type?: string; summary?: string }>;
  record?: Array<{ type?: string; summary?: string }>;
}
interface EspnCompetition {
  id: string;
  date: string;
  timeValid?: boolean;
  attendance?: number;
  playByPlayAvailable?: boolean;
  venue?: { fullName?: string; address?: { city?: string } };
  competitors: EspnCompetitor[];
  status?: EspnStatus;
}
interface EspnEvent {
  id: string;
  date: string;
  season?: { year?: number; slug?: string };
  status: EspnStatus;
  competitions: EspnCompetition[];
}
interface EspnScoreboard {
  events?: EspnEvent[];
  leagues?: Array<{ logos?: Array<{ href: string }>; season?: { displayName?: string } }>;
}

/* ---------------------------- normalizers ----------------------------- */

const regulationPeriods = (c: CompetitionConfig) => (c.periodFormat === 'halves' ? 2 : 4);

export function periodLabelFor(period: number, c: CompetitionConfig): string {
  const reg = regulationPeriods(c);
  if (period > reg) return period - reg === 1 ? 'OT' : `${period - reg}OT`;
  return c.periodFormat === 'halves' ? `H${period}` : `Q${period}`;
}

export function mapEspnStatus(s: EspnStatus | undefined, c: CompetitionConfig): GameStatus {
  const name = s?.type?.name ?? '';
  const state = s?.type?.state;
  if (name === 'STATUS_POSTPONED') return 'postponed';
  if (name === 'STATUS_CANCELED' || name === 'STATUS_CANCELLED') return 'cancelled';
  if (state === 'pre') return 'scheduled';
  if (state === 'post') return 'finished';
  if (state === 'in') {
    if (name === 'STATUS_HALFTIME') return 'halftime';
    if (name === 'STATUS_END_PERIOD') return 'quarter_break';
    if ((s?.period ?? 0) > regulationPeriods(c)) return 'overtime';
    return 'live';
  }
  return 'unavailable';
}

function teamRef(c: CompetitionConfig, t: EspnTeam): TeamRef {
  return {
    id: encodeId('espn', c.id, t.id),
    name: t.displayName ?? t.name ?? 'Unknown team',
    shortName: t.shortDisplayName ?? t.name ?? null,
    abbreviation: t.abbreviation ?? null,
    logoUrl: httpsOrNull(t.logo ?? t.logos?.[0]?.href),
  };
}

function scoreOf(s: EspnCompetitor['score']): number | null {
  if (s === undefined || s === null) return null;
  return typeof s === 'object' ? toInt(s.value ?? s.displayValue) : toInt(s);
}

function gameTeam(c: CompetitionConfig, comp: EspnCompetitor, started: boolean): GameTeam {
  const periods = comp.linescores?.map((l) => toInt(l.value ?? l.displayValue));
  const records = comp.records ?? comp.record;
  return {
    ...teamRef(c, comp.team),
    score: started ? scoreOf(comp.score) : null,
    periodScores: started && periods?.length && periods.every((p) => p !== null) ? (periods as number[]) : null,
    winner: typeof comp.winner === 'boolean' && started ? comp.winner : null,
    record: records?.find((r) => r.type === 'total')?.summary ?? records?.[0]?.summary ?? null,
  };
}

export function normalizeEspnGame(
  c: CompetitionConfig,
  ev: { id: string; date: string; season?: { year?: number } },
  comp: EspnCompetition,
  status: EspnStatus | undefined,
  source: SourceMeta,
  compLogo: string | null = null,
): Game {
  const st = mapEspnStatus(status, c);
  const started = st !== 'scheduled' && st !== 'postponed' && st !== 'cancelled' && st !== 'unavailable';
  const home = comp.competitors.find((x) => x.homeAway === 'home') ?? comp.competitors[0];
  const away = comp.competitors.find((x) => x.homeAway === 'away') ?? comp.competitors[1];
  const period = status?.period && status.period > 0 ? status.period : null;
  const hasBox = started;

  return {
    id: encodeId('espn', c.id, ev.id),
    provider: 'espn',
    competition: competitionRef(c, compLogo),
    season: ev.season?.year ? String(ev.season.year) : null,
    startTime: new Date(comp.date ?? ev.date).toISOString(),
    startTimeConfirmed: comp.timeValid !== false,
    status: st,
    statusDetail: status?.type?.shortDetail ?? status?.type?.detail ?? null,
    period: started ? period : null,
    periodLabel: started && period ? periodLabelFor(period, c) : null,
    clock: (st === 'live' || st === 'overtime') && status?.displayClock ? status.displayClock : null,
    home: gameTeam(c, home, started),
    away: gameTeam(c, away, started),
    venue: comp.venue?.fullName ? { name: comp.venue.fullName, city: comp.venue.address?.city ?? null } : null,
    detail: { boxScore: hasBox, playByPlay: hasBox && comp.playByPlayAvailable !== false, teamStats: hasBox },
    source,
  };
}

export function normalizeScoreboard(c: CompetitionConfig, sb: EspnScoreboard, source: SourceMeta): Game[] {
  const logo = httpsOrNull(sb.leagues?.[0]?.logos?.[0]?.href);
  return (sb.events ?? [])
    .filter((e) => e.competitions?.[0]?.competitors?.length === 2)
    .map((e) => normalizeEspnGame(c, e, e.competitions[0], e.status ?? e.competitions[0].status, source, logo));
}

/* ------------------------------ fetching ------------------------------ */

function espnSlug(c: CompetitionConfig): string {
  const slug = c.providerKeys.espn;
  if (!slug) throw new Error(`Competition ${c.id} has no ESPN slug`);
  return slug;
}

/** ESPN's scoreboard `dates` are US Eastern calendar days. */
function easternDateKey(d: Date): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return p.replaceAll('-', '');
}

const isCollege = (c: CompetitionConfig) => c.category === 'ncaa';

async function scoreboard(c: CompetitionConfig, espnDate: string): Promise<Sourced<EspnScoreboard>> {
  const slug = espnSlug(c);
  // College: groups=50 = all Division I (default shows only featured games).
  const extra = isCollege(c) ? '&groups=50&limit=300' : '&limit=200';
  return cachedSource(
    'espn',
    `scoreboard:${slug}:${espnDate}`,
    () => fetchJson<EspnScoreboard>(`${SITE}/${slug}/scoreboard?dates=${espnDate}${extra}`, { provider: 'espn', limiter: limiters.espn }),
    (sb) => gamesCachePolicy(normalizeScoreboard(c, sb, { provider: 'espn', fetchedAt: new Date().toISOString(), stale: false })),
  );
}

/** Every US-Eastern calendar date overlapping the window (ESPN rejects ranges). */
export function easternDatesInWindow(w: TimeWindow): string[] {
  const out = new Set<string>();
  const end = w.to.getTime() - 1;
  for (let t = w.from.getTime(); t < end; t += 12 * 3_600_000) out.add(easternDateKey(new Date(t)));
  out.add(easternDateKey(new Date(end)));
  return [...out];
}

export async function getGames(c: CompetitionConfig, w: TimeWindow): Promise<Sourced<Game[]>> {
  const dates = easternDatesInWindow(w);
  const boards = await Promise.all(dates.map((d) => scoreboard(c, d)));
  const seen = new Set<string>();
  const games: Game[] = [];
  for (const b of boards) {
    for (const g of normalizeScoreboard(c, b.data, b.source)) {
      if (!seen.has(g.id) && inWindow(g.startTime, w)) {
        seen.add(g.id);
        games.push(g);
      }
    }
  }
  // Report the oldest underlying fetch as the response's freshness.
  const source = boards.map((b) => b.source).sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt))[0] ?? {
    provider: 'espn' as const,
    fetchedAt: new Date().toISOString(),
    stale: false,
  };
  return { data: games, source: { ...source, stale: boards.some((b) => b.source.stale) } };
}

/* ---------------------------- game detail ----------------------------- */

interface EspnAthleteEntry {
  athlete?: { id: string; displayName?: string; shortName?: string; jersey?: string; headshot?: { href?: string }; position?: { abbreviation?: string } };
  starter?: boolean;
  didNotPlay?: boolean;
  reason?: string;
  stats?: string[];
}
interface EspnSummary {
  header?: { season?: { year?: number }; competitions?: Array<EspnCompetition & { boxscoreAvailable?: boolean; playByPlaySource?: string }> };
  boxscore?: {
    teams?: Array<{ team: EspnTeam; homeAway?: string; statistics?: Array<{ name: string; displayValue?: string }> }>;
    players?: Array<{ team: EspnTeam; statistics?: Array<{ keys?: string[]; athletes?: EspnAthleteEntry[] }> }>;
  };
  gameInfo?: { venue?: { fullName?: string; address?: { city?: string } }; attendance?: number; officials?: Array<{ displayName?: string; fullName?: string }> };
  videos?: Array<{ id?: number | string; headline?: string; duration?: number; thumbnail?: string; originalPublishDate?: string; links?: { web?: { href?: string } } }>;
  plays?: Array<{
    id: string;
    text?: string;
    period?: { number?: number };
    clock?: { displayValue?: string };
    team?: { id?: string };
    homeScore?: number;
    awayScore?: number;
    scoringPlay?: boolean;
  }>;
}

const statOrNull = (v: string | undefined) => (v === undefined || v === '' || v === '--' ? null : v);

export function normalizePlayerLine(c: CompetitionConfig, keys: string[], a: EspnAthleteEntry): PlayerGameLine {
  const get = (k: string) => {
    const i = keys.indexOf(k);
    return i >= 0 ? statOrNull(a.stats?.[i]) : null;
  };
  const dnp = Boolean(a.didNotPlay) || !a.stats || a.stats.length === 0;
  const ath = a.athlete!;
  return {
    player: { id: encodeId('espn', c.id, ath.id), name: ath.displayName ?? ath.shortName ?? 'Unknown', headshotUrl: httpsOrNull(ath.headshot?.href) },
    jersey: ath.jersey ?? null,
    position: ath.position?.abbreviation ?? null,
    starter: typeof a.starter === 'boolean' ? a.starter : null,
    didNotPlay: dnp,
    dnpReason: dnp ? (a.reason ?? null) : null,
    minutes: dnp ? null : get('minutes'),
    points: dnp ? null : toInt(get('points')),
    rebounds: dnp ? null : toInt(get('rebounds')),
    offensiveRebounds: dnp ? null : toInt(get('offensiveRebounds')),
    defensiveRebounds: dnp ? null : toInt(get('defensiveRebounds')),
    assists: dnp ? null : toInt(get('assists')),
    steals: dnp ? null : toInt(get('steals')),
    blocks: dnp ? null : toInt(get('blocks')),
    turnovers: dnp ? null : toInt(get('turnovers')),
    fouls: dnp ? null : toInt(get('fouls')),
    plusMinus: dnp ? null : toInt(get('plusMinus')),
    fieldGoals: dnp ? null : madeAttempted(get('fieldGoalsMade-fieldGoalsAttempted')),
    threePointers: dnp ? null : madeAttempted(get('threePointFieldGoalsMade-threePointFieldGoalsAttempted')),
    freeThrows: dnp ? null : madeAttempted(get('freeThrowsMade-freeThrowsAttempted')),
  };
}

function teamTotals(c: CompetitionConfig, t: { team: EspnTeam; statistics?: Array<{ name: string; displayValue?: string }> }): TeamGameStats {
  const s = (n: string) => t.statistics?.find((x) => x.name === n)?.displayValue;
  return {
    team: teamRef(c, t.team),
    fieldGoals: madeAttempted(s('fieldGoalsMade-fieldGoalsAttempted')),
    threePointers: madeAttempted(s('threePointFieldGoalsMade-threePointFieldGoalsAttempted')),
    freeThrows: madeAttempted(s('freeThrowsMade-freeThrowsAttempted')),
    rebounds: toInt(s('totalRebounds')),
    offensiveRebounds: toInt(s('offensiveRebounds')),
    defensiveRebounds: toInt(s('defensiveRebounds')),
    assists: toInt(s('assists')),
    steals: toInt(s('steals')),
    blocks: toInt(s('blocks')),
    turnovers: toInt(s('totalTurnovers') ?? s('turnovers')),
    fouls: toInt(s('fouls')),
  };
}

export function normalizeSummary(c: CompetitionConfig, eventId: string, sum: EspnSummary, source: SourceMeta): GameDetail {
  const hc = sum.header?.competitions?.[0];
  if (!hc || hc.competitors?.length !== 2) throw new NotFoundError('Game not found');
  const game = normalizeEspnGame(c, { id: eventId, date: hc.date, season: sum.header?.season }, hc, hc.status, source);

  const homeTeamId = hc.competitors.find((x) => x.homeAway === 'home')?.team.id;
  const side = (teamId: string) => (teamId === homeTeamId ? 'home' : 'away');

  let boxScore: Availability<BoxScore>;
  const players = sum.boxscore?.players ?? [];
  if (players.length === 2 && players.every((p) => (p.statistics?.[0]?.athletes?.length ?? 0) > 0)) {
    const box = {} as BoxScore;
    for (const p of players) {
      const block = p.statistics![0];
      const keys = block.keys ?? [];
      const totalsRaw = sum.boxscore?.teams?.find((t) => t.team.id === p.team.id);
      box[side(p.team.id)] = {
        team: teamRef(c, p.team),
        players: (block.athletes ?? []).filter((a) => a.athlete?.id).map((a) => normalizePlayerLine(c, keys, a)),
        totals: totalsRaw ? teamTotals(c, totalsRaw) : null,
      };
    }
    boxScore = { available: true, data: box, source };
  } else {
    boxScore = {
      available: false,
      reason: game.status === 'scheduled' ? 'The box score will be available once the game starts.' : 'ESPN has not published a box score for this game.',
    };
  }

  let playByPlay: Availability<PlayByPlayEvent[]>;
  const plays = sum.plays ?? [];
  if (plays.length > 0) {
    playByPlay = {
      available: true,
      source,
      data: plays.map((p) => ({
        id: String(p.id),
        period: p.period?.number ?? 0,
        clock: p.clock?.displayValue ?? null,
        text: p.text ?? '',
        teamId: p.team?.id ? encodeId('espn', c.id, p.team.id) : null,
        homeScore: toInt(p.homeScore),
        awayScore: toInt(p.awayScore),
        scoringPlay: Boolean(p.scoringPlay),
      })),
    };
  } else {
    playByPlay = {
      available: false,
      reason: game.status === 'scheduled' ? 'Play-by-play starts when the game tips off.' : 'ESPN does not provide play-by-play for this game.',
    };
  }

  const clips: Highlight[] = (sum.videos ?? [])
    .map((v): Highlight | null => {
      const url = httpsOrNull(v.links?.web?.href);
      if (!url || !v.headline) return null;
      return {
        id: String(v.id ?? url),
        title: v.headline,
        thumbnailUrl: httpsOrNull(v.thumbnail),
        durationSeconds: typeof v.duration === 'number' && v.duration > 0 ? v.duration : null,
        url,
        publisher: 'ESPN',
        publishedAt: v.originalPublishDate ? new Date(v.originalPublishDate).toISOString() : null,
      };
    })
    .filter((h): h is Highlight => h !== null);
  const highlights: Availability<Highlight[]> = clips.length
    ? { available: true, data: clips, source }
    : { available: false, reason: game.status === 'finished' ? 'No highlights have been published for this game.' : 'Highlights usually appear after the game.' };

  const gi = sum.gameInfo;
  const officials = gi?.officials?.map((o) => o.displayName ?? o.fullName ?? '').filter(Boolean) ?? [];
  return {
    game: gi?.venue?.fullName ? { ...game, venue: { name: gi.venue.fullName, city: gi.venue.address?.city ?? null } } : game,
    info: {
      venue: gi?.venue?.fullName ? { name: gi.venue.fullName, city: gi.venue.address?.city ?? null } : game.venue,
      attendance: toInt(gi?.attendance) || null, // ESPN reports 0 for unknown attendance
      officials: officials.length ? officials : null,
    },
    boxScore,
    playByPlay,
    highlights,
  };
}

export async function getGameDetail(c: CompetitionConfig, eventId: string): Promise<GameDetail> {
  if (!/^\d{1,15}$/.test(eventId)) throw new NotFoundError('Game not found');
  const slug = espnSlug(c);
  const r = await cachedSource(
    'espn',
    `summary:${slug}:${eventId}`,
    () => fetchJson<EspnSummary>(`${SITE}/${slug}/summary?event=${eventId}`, { provider: 'espn', limiter: limiters.espn }),
    (sum) => {
      const st = mapEspnStatus(sum.header?.competitions?.[0]?.status, c);
      if (st === 'finished') return { ttlMs: 12 * HOUR, staleMs: 7 * DAY };
      if (st === 'scheduled' || st === 'postponed' || st === 'cancelled') return { ttlMs: 5 * MINUTE, staleMs: DAY };
      return { ttlMs: 20_000, staleMs: 2 * MINUTE };
    },
  );
  return normalizeSummary(c, eventId, r.data, r.source);
}

/* ------------------------------ standings ----------------------------- */

interface EspnStandingsNode {
  id?: string;
  name?: string;
  children?: EspnStandingsNode[];
  standings?: {
    seasonDisplayName?: string;
    entries?: Array<{ team: EspnTeam; stats?: Array<{ name?: string; abbreviation?: string; displayValue?: string; value?: number }> }>;
  };
}

export function normalizeStandings(c: CompetitionConfig, root: EspnStandingsNode, source: SourceMeta): Standings {
  const groups: Standings['groups'] = [];
  let season: string | null = null;

  const visit = (node: EspnStandingsNode) => {
    if (node.standings?.entries?.length) {
      season ??= node.standings.seasonDisplayName ?? null;
      const rows: StandingsRow[] = node.standings.entries.map((e) => {
        const stat = (n: string) => e.stats?.find((s) => s.name === n);
        const v = (n: string) => toNum(stat(n)?.value);
        const wins = v('wins');
        const losses = v('losses');
        const gb = stat('gamesBehind');
        const extra: Record<string, string> = {};
        for (const [label, n] of [['Home', 'Home'], ['Away', 'Road'], ['Conf', 'vs. Conf.'], ['L10', 'Last Ten Games']] as const) {
          const dv = stat(n)?.displayValue;
          if (dv) extra[label] = dv;
        }
        return {
          position: v('playoffSeed') ?? 0,
          team: teamRef(c, { ...e.team, logo: e.team.logos?.[0]?.href }),
          gamesPlayed: wins !== null && losses !== null ? wins + losses : null,
          wins,
          losses,
          winPct: v('winPercent'),
          pointsFor: v('pointsFor'),
          pointsAgainst: v('pointsAgainst'),
          pointDifferential: v('pointDifferential'),
          gamesBehind: gb?.displayValue === '-' ? 0 : toNum(gb?.value),
          streak: stat('streak')?.displayValue ?? null,
          extra,
        };
      });
      // ESPN entries are unordered: sort by seed, then win% as fallback.
      rows.sort((a, b) => (a.position || 999) - (b.position || 999) || (b.winPct ?? 0) - (a.winPct ?? 0));
      rows.forEach((r, i) => (r.position = i + 1));
      groups.push({ id: node.id ?? String(groups.length), name: node.name ?? 'Standings', rows });
    }
    node.children?.forEach(visit);
  };
  visit(root);
  return { competition: competitionRef(c), season, kind: 'official', groups, source };
}

export async function getStandings(c: CompetitionConfig): Promise<Standings> {
  const slug = espnSlug(c);
  const r = await cachedSource(
    'espn',
    `standings:${slug}`,
    () => fetchJson<EspnStandingsNode>(`${CORE}/${slug}/standings`, { provider: 'espn', limiter: limiters.espn }),
    { ttlMs: 15 * MINUTE, staleMs: DAY },
  );
  const s = normalizeStandings(c, r.data, r.source);
  if (s.groups.length === 0) throw new NotFoundError(`No standings published for ${c.name}`);
  return s;
}
