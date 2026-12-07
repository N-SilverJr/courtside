import { encodeId, type SearchResult, type SourceMeta } from '@courtside/shared';
import { COMPETITIONS, enabledConfigs } from '../../config/competitions';
import { env } from '../../config/env';
import { DAY, HOUR, MINUTE } from '../../utils/cache';
import { fetchJson } from '../../utils/http';
import { euroleagueSeasonCode } from '../../utils/season';
import { localDayWindow } from '../../utils/time';
import { limiters } from './providers';
import { cachedSource, displayName, httpsOrNull } from './shared';
import { getGames } from './sportsDataService';

/**
 * Global search across competitions, teams, players and today's matches.
 * Teams/players: ESPN search (basketball leagues only) + EuroLeague/EuroCup
 * club and player lists. Matches: today's games in the user's timezone.
 */

export const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Every query word must prefix some word of the candidate ("leb jam" → "LeBron James"). */
export function matches(query: string, candidate: string): boolean {
  const words = normalize(candidate).split(' ');
  return normalize(query).split(' ').filter(Boolean).every((q) => words.some((w) => w.startsWith(q)));
}

/** ESPN league ids in search uids (s:40~l:{id}~a|t:{id}) → our competition ids. */
export const ESPN_SEARCH_LEAGUES: Record<string, string> = { '46': 'nba', '59': 'wnba', '41': 'ncaam', '54': 'ncaaw' };

interface EspnSearchContent {
  uid?: string;
  type?: string;
  displayName?: string;
  description?: string;
  subtitle?: string;
  image?: { default?: string };
}

export function parseEspnSearch(raw: { results?: Array<{ type?: string; contents?: EspnSearchContent[] }> }, enabled: Set<string>): SearchResult[] {
  const out: SearchResult[] = [];
  for (const group of raw.results ?? []) {
    if (group.type !== 'player' && group.type !== 'team') continue;
    for (const c of group.contents ?? []) {
      const m = /^s:40~l:(\d+)~([at]):(\d+)$/.exec(c.uid ?? '');
      if (!m) continue; // not basketball, or unexpected id format
      const comp = ESPN_SEARCH_LEAGUES[m[1]];
      if (!comp || !enabled.has(comp) || !c.displayName) continue;
      const short = COMPETITIONS.find((x) => x.id === comp)?.shortName ?? comp.toUpperCase();
      out.push({
        type: m[2] === 'a' ? 'player' : 'team',
        id: encodeId('espn', comp, m[3]),
        title: c.displayName,
        subtitle: m[2] === 'a' ? [c.subtitle, short].filter(Boolean).join(' · ') : short,
        imageUrl: httpsOrNull(c.image?.default),
      });
    }
  }
  return out;
}

async function espnSearch(q: string, enabled: Set<string>) {
  const r = await cachedSource(
    'espn',
    `search:${normalize(q)}`,
    () => fetchJson<{ results?: Array<{ type?: string; contents?: EspnSearchContent[] }> }>(
      `https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(q)}&limit=15`,
      { provider: 'espn', limiter: limiters.espn, retries: 1 },
    ),
    { ttlMs: 30 * MINUTE, staleMs: DAY },
  );
  return { data: parseEspnSearch(r.data, enabled), source: r.source };
}

interface ElClub { code: string; name: string; images?: { crest?: string } }
interface ElPlayerRow { player: { code: string; name: string; imageUrl?: string; team?: { name: string } } }

async function euroleagueSearch(q: string): Promise<{ data: SearchResult[]; source: SourceMeta | null }> {
  const results: SearchResult[] = [];
  let source: SourceMeta | null = null;
  for (const c of enabledConfigs().filter((x) => x.primaryProvider === 'euroleague')) {
    const l = c.providerKeys.euroleague!;
    const season = euroleagueSeasonCode(l as 'E' | 'U');
    const [clubs, players] = await Promise.all([
      cachedSource('euroleague', `clubs:${season}`, () => fetchJson<{ data: ElClub[] }>(`https://api-live.euroleague.net/v2/competitions/${l}/seasons/${season}/clubs`, { provider: 'euroleague', limiter: limiters.euroleague }), { ttlMs: DAY, staleMs: 7 * DAY }).catch(() => null),
      cachedSource('euroleague', `playerstats:${season}`, () => fetchJson<{ players: ElPlayerRow[] }>(`https://api-live.euroleague.net/v3/competitions/${l}/statistics/players/traditional?seasonMode=Single&seasonCode=${season}&statisticMode=PerGame&limit=500`, { provider: 'euroleague', limiter: limiters.euroleague }), { ttlMs: 6 * HOUR, staleMs: 7 * DAY }).catch(() => null),
    ]);
    source ??= clubs?.source ?? players?.source ?? null;
    for (const club of clubs?.data.data ?? []) {
      if (matches(q, club.name)) results.push({ type: 'team', id: encodeId('euroleague', 'club', club.code), title: club.name, subtitle: c.shortName, imageUrl: httpsOrNull(club.images?.crest) });
    }
    for (const p of players?.data.players ?? []) {
      const name = displayName(p.player.name);
      if (matches(q, name)) results.push({ type: 'player', id: encodeId('euroleague', 'person', `P${p.player.code}`), title: name, subtitle: [p.player.team?.name, c.shortName].filter(Boolean).join(' · '), imageUrl: httpsOrNull(p.player.imageUrl) });
    }
  }
  return { data: results, source };
}

export interface SearchResponse {
  results: SearchResult[];
  sources: SourceMeta[];
  warnings: string[];
}

const PER_TYPE = 8;

export async function search(q: string, tz: string): Promise<SearchResponse> {
  const enabled = new Set(enabledConfigs().map((c) => c.id));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

  const competitions: SearchResult[] = enabledConfigs()
    .filter((c) => matches(q, `${c.name} ${c.shortName} ${c.region}`))
    .map((c) => ({ type: 'competition', id: c.id, title: c.name, subtitle: c.region, imageUrl: null }));

  const [espnR, elR, gamesR] = await Promise.allSettled([
    env.ENABLE_ESPN ? espnSearch(q, enabled) : Promise.resolve({ data: [] as SearchResult[], source: null }),
    euroleagueSearch(q),
    getGames(localDayWindow(today, tz)),
  ]);

  const warnings: string[] = [];
  const sources: SourceMeta[] = [];
  const people: SearchResult[] = [];
  if (espnR.status === 'fulfilled') {
    people.push(...espnR.value.data);
    if (espnR.value.source) sources.push(espnR.value.source);
  } else warnings.push('NBA, WNBA and college search is unavailable right now.');
  if (elR.status === 'fulfilled') {
    people.push(...elR.value.data);
    if (elR.value.source) sources.push(elR.value.source);
  } else warnings.push('EuroLeague search is unavailable right now.');

  const games: SearchResult[] =
    gamesR.status === 'fulfilled'
      ? gamesR.value.games
          .filter((g) => matches(q, g.home.name) || matches(q, g.away.name))
          .map((g) => ({
            type: 'game' as const,
            id: g.id,
            title: `${g.away.name} at ${g.home.name}`,
            subtitle: g.competition.name,
            imageUrl: g.home.logoUrl,
          }))
      : [];

  const dedupe = (list: SearchResult[]) => [...new Map(list.map((r) => [r.id, r])).values()];
  const teams = dedupe(people.filter((r) => r.type === 'team')).slice(0, PER_TYPE);
  const players = dedupe(people.filter((r) => r.type === 'player')).slice(0, PER_TYPE);
  return { results: [...competitions, ...teams, ...players, ...games.slice(0, PER_TYPE)], sources, warnings };
}
