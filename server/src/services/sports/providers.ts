import type { Attribution, ProviderId, ProviderStatus } from '@courtside/shared';
import { env } from '../../config/env';
import { providerCache, MINUTE } from '../../utils/cache';
import { fetchJson, fetchText } from '../../utils/http';
import { RateLimiter } from '../../utils/rateLimiter';

/**
 * Provider descriptors, per-provider rate limiters, and lightweight
 * connectivity probes. Service adapters (Phase 3) import `limiters` from here
 * so every call to a provider shares one quota.
 */

export const limiters: Record<ProviderId, RateLimiter> = {
  // Published: 30/min. Stay below it.
  thesportsdb: new RateLimiter('thesportsdb', { capacity: 10, perMinute: 25 }),
  // Published free tier: 5/min.
  balldontlie: new RateLimiter('balldontlie', { capacity: 2, perMinute: 4 }),
  // Published: ~10,000/day/IP ≈ 6.9/min sustained.
  sportscore: new RateLimiter('sportscore', { capacity: 10, perMinute: 6 }),
  // Unpublished: conservative self-limits.
  espn: new RateLimiter('espn', { capacity: 20, perMinute: 60 }),
  euroleague: new RateLimiter('euroleague', { capacity: 20, perMinute: 60 }),
  rss: new RateLimiter('rss', { capacity: 10, perMinute: 30 }),
};

export const ATTRIBUTIONS: Partial<Record<ProviderId, Attribution>> = {
  sportscore: { provider: 'sportscore', label: 'Powered by SportScore', url: 'https://sportscore.com/' },
  thesportsdb: { provider: 'thesportsdb', label: 'Images and metadata: TheSportsDB', url: 'https://www.thesportsdb.com/' },
  espn: { provider: 'espn', label: 'Data: ESPN', url: 'https://www.espn.com/' },
  euroleague: { provider: 'euroleague', label: 'Data: EuroLeague Basketball', url: 'https://www.euroleaguebasketball.net/' },
  balldontlie: { provider: 'balldontlie', label: 'Data: BALLDONTLIE', url: 'https://www.balldontlie.io/' },
};

interface ProviderDescriptor {
  id: ProviderId;
  name: string;
  role: string;
  official: boolean;
  rateLimit: string;
  notes: string[];
  enabled: () => boolean;
  configured: () => boolean;
  /** Cheap request proving the provider is reachable and returning usable data. */
  probe: () => Promise<string>;
}

const PROVIDERS: ProviderDescriptor[] = [
  {
    id: 'espn',
    name: 'ESPN (public JSON endpoints)',
    role: 'Scores, box scores, play-by-play and standings for NBA, WNBA, NCAA, G League and FIBA',
    official: false,
    rateLimit: 'Not published (self-limited to 60/min)',
    notes: ['Unofficial and undocumented; may change without notice.', 'Disable with ENABLE_ESPN=false.'],
    enabled: () => env.ENABLE_ESPN,
    configured: () => true,
    probe: async () => {
      const d = await fetchJson<{ events?: unknown[] }>(
        'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
        { provider: 'espn', limiter: limiters.espn, retries: 0 },
      );
      return `NBA scoreboard returned ${d.events?.length ?? 0} games`;
    },
  },
  {
    id: 'euroleague',
    name: 'EuroLeague public API',
    role: 'EuroLeague and EuroCup schedules, results, box scores and play-by-play',
    official: true,
    rateLimit: 'Not published (self-limited to 60/min)',
    notes: ['Public API with Swagger docs; no key required.'],
    enabled: () => env.ENABLE_EUROLEAGUE,
    configured: () => true,
    probe: async () => {
      const d = await fetchJson<{ data?: unknown[] }>(
        'https://api-live.euroleague.net/v2/competitions/E/seasons',
        { provider: 'euroleague', limiter: limiters.euroleague, retries: 0 },
      );
      return `EuroLeague seasons endpoint returned ${d.data?.length ?? 0} seasons`;
    },
  },
  {
    id: 'thesportsdb',
    name: 'TheSportsDB',
    role: 'Team badges, player photos and descriptive metadata',
    official: true,
    rateLimit: '30 requests/min (free key)',
    notes: ['Free key caps most list endpoints (e.g. 10 players per team, 3 events per day).'],
    enabled: () => true,
    configured: () => Boolean(env.THESPORTSDB_API_KEY),
    probe: async () => {
      const d = await fetchJson<{ leagues?: Array<{ strLeague: string }> }>(
        `https://www.thesportsdb.com/api/v1/json/${env.THESPORTSDB_API_KEY}/lookupleague.php?id=4387`,
        { provider: 'thesportsdb', limiter: limiters.thesportsdb, retries: 0 },
      );
      return d.leagues?.[0] ? `League lookup returned "${d.leagues[0].strLeague}"` : 'League lookup returned no data';
    },
  },
  {
    id: 'sportscore',
    name: 'SportScore',
    role: 'Recent and live scores for leagues not covered elsewhere',
    official: true,
    rateLimit: '~10,000 requests/day per IP (widget endpoints)',
    notes: ['Requires a visible "Powered by SportScore" link wherever its data is shown.', 'Cannot be queried by date (rolling recent/live window).'],
    enabled: () => env.ENABLE_SPORTSCORE,
    configured: () => true,
    probe: async () => {
      const d = await fetchJson<{ matches?: unknown[] }>(
        'https://sportscore.com/api/widget/matches/?sport=basketball&limit=1',
        { provider: 'sportscore', limiter: limiters.sportscore, retries: 0 },
      );
      return `Widget endpoint returned ${d.matches?.length ?? 0} match(es)`;
    },
  },
  {
    id: 'balldontlie',
    name: 'BALLDONTLIE',
    role: 'NBA teams, players and games (fallback when ESPN is disabled)',
    official: true,
    rateLimit: '5 requests/min (free tier)',
    notes: ['Free tier excludes stats, box scores, standings and play-by-play.'],
    enabled: () => true,
    configured: () => Boolean(env.BALLDONTLIE_API_KEY),
    probe: async () => {
      if (!env.BALLDONTLIE_API_KEY) throw new Error('No BALLDONTLIE_API_KEY configured');
      const d = await fetchJson<{ data?: unknown[] }>('https://api.balldontlie.io/v1/teams', {
        provider: 'balldontlie',
        limiter: limiters.balldontlie,
        retries: 0,
        headers: { Authorization: env.BALLDONTLIE_API_KEY },
      });
      return `Teams endpoint returned ${d.data?.length ?? 0} teams`;
    },
  },
  {
    id: 'rss',
    name: 'News RSS feeds',
    role: 'Basketball headlines from ESPN, CBS Sports, Yahoo Sports, Eurohoops and TalkBasket',
    official: true,
    rateLimit: 'Self-limited to 30/min; cached 10 min',
    notes: ['Only headline, excerpt, image and link are shown; articles open on the publisher site.'],
    enabled: () => true,
    configured: () => true,
    probe: async () => {
      const xml = await fetchText('https://www.espn.com/espn/rss/nba/news', {
        provider: 'rss',
        limiter: limiters.rss,
        retries: 0,
      });
      const items = xml.match(/<item[\s>]/g)?.length ?? 0;
      if (items === 0) throw new Error('Feed returned no items');
      return `ESPN NBA feed returned ${items} items`;
    },
  },
];

async function runProbe(p: ProviderDescriptor): Promise<NonNullable<ProviderStatus['probe']>> {
  const started = Date.now();
  try {
    const message = await p.probe();
    return { ok: true, latencyMs: Date.now() - started, checkedAt: new Date().toISOString(), message };
  } catch (err) {
    return {
      ok: false,
      latencyMs: null,
      checkedAt: new Date().toISOString(),
      message: err instanceof Error ? err.message : 'Probe failed',
    };
  }
}

export async function getProviderStatuses(withProbe: boolean): Promise<ProviderStatus[]> {
  return Promise.all(
    PROVIDERS.map(async (p) => {
      const enabled = p.enabled();
      const configured = p.configured();
      let probe: ProviderStatus['probe'] = null;
      if (withProbe && enabled && configured) {
        // Cache probe results so this endpoint can't be used to burn provider quota.
        const r = await providerCache.getOrLoad(`probe:${p.id}`, () => runProbe(p), { ttlMs: 5 * MINUTE });
        probe = r.value;
      }
      return {
        id: p.id,
        name: p.name,
        role: p.role,
        enabled,
        configured,
        official: p.official,
        rateLimit: p.rateLimit,
        attribution: ATTRIBUTIONS[p.id] ?? null,
        notes: p.notes,
        probe,
      };
    }),
  );
}
