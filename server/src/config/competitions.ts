import type { Competition, CompetitionCapabilities, ProviderId } from '@courtside/shared';
import { env } from './env';
import { calendarSeasonLabel, crossYearSeasonLabel } from '../utils/season';

/**
 * Competition registry: the single source of truth for which provider serves
 * each competition and which features are genuinely supported for free.
 * See docs/DATA_SOURCES.md for the evidence behind each capability flag.
 */

export interface CompetitionConfig extends Omit<Competition, 'currentSeason' | 'logoUrl'> {
  /** Provider-specific identifiers. */
  providerKeys: Partial<Record<ProviderId, string>>;
  seasonStyle: 'cross-year' | 'calendar';
  /** Lower = shown first. */
  priority: number;
  /** Feature flag that must be on for this competition to be listed. */
  requires: () => boolean;
}

const FULL: CompetitionCapabilities = {
  scores: true,
  scheduleByDate: true,
  liveClock: true,
  periodScores: true,
  boxScore: true,
  playByPlay: true,
  standings: true,
  rosters: true,
  playerStats: true,
};

const espnOn = () => env.ENABLE_ESPN;
const euroleagueOn = () => env.ENABLE_EUROLEAGUE;

export const COMPETITIONS: CompetitionConfig[] = [
  {
    id: 'nba', name: 'NBA', shortName: 'NBA', category: 'nba', region: 'USA & Canada', gender: 'men',
    periodFormat: 'quarters', primaryProvider: 'espn', capabilities: FULL, coverageNote: null,
    providerKeys: { espn: 'nba', thesportsdb: '4387', balldontlie: 'nba' },
    seasonStyle: 'cross-year', priority: 1, requires: () => env.ENABLE_ESPN || Boolean(env.BALLDONTLIE_API_KEY),
  },
  {
    id: 'wnba', name: 'WNBA', shortName: 'WNBA', category: 'wnba', region: 'USA', gender: 'women',
    periodFormat: 'quarters', primaryProvider: 'espn', capabilities: FULL, coverageNote: null,
    providerKeys: { espn: 'wnba', thesportsdb: '4516' },
    seasonStyle: 'calendar', priority: 2, requires: espnOn,
  },
  {
    id: 'ncaam', name: "NCAA Division I Men's Basketball", shortName: 'NCAAM', category: 'ncaa', region: 'USA', gender: 'men',
    periodFormat: 'halves', primaryProvider: 'espn', capabilities: FULL,
    coverageNote: 'Box scores are most complete for Division I games involving ranked or major-conference teams.',
    providerKeys: { espn: 'mens-college-basketball', thesportsdb: '4607' },
    seasonStyle: 'cross-year', priority: 3, requires: espnOn,
  },
  {
    id: 'ncaaw', name: "NCAA Division I Women's Basketball", shortName: 'NCAAW', category: 'ncaa', region: 'USA', gender: 'women',
    periodFormat: 'quarters', primaryProvider: 'espn', capabilities: FULL, coverageNote: null,
    providerKeys: { espn: 'womens-college-basketball' },
    seasonStyle: 'cross-year', priority: 4, requires: espnOn,
  },
  {
    id: 'euroleague', name: 'EuroLeague', shortName: 'EuroLeague', category: 'euroleague', region: 'Europe', gender: 'men',
    periodFormat: 'quarters', primaryProvider: 'euroleague',
    capabilities: { ...FULL, rosters: false },
    coverageNote: 'Official standings are published after each round. Team rosters are not connected yet.',
    providerKeys: { euroleague: 'E', thesportsdb: '4546' },
    seasonStyle: 'cross-year', priority: 5, requires: euroleagueOn,
  },
  {
    id: 'eurocup', name: 'EuroCup', shortName: 'EuroCup', category: 'euroleague', region: 'Europe', gender: 'men',
    periodFormat: 'quarters', primaryProvider: 'euroleague',
    capabilities: { ...FULL, rosters: false },
    coverageNote: 'Official standings are published after each round. Team rosters are not connected yet.',
    providerKeys: { euroleague: 'U', thesportsdb: '4547' },
    seasonStyle: 'cross-year', priority: 6, requires: euroleagueOn,
  },
  {
    id: 'gleague', name: 'NBA G League', shortName: 'G League', category: 'nba', region: 'USA', gender: 'men',
    periodFormat: 'quarters', primaryProvider: 'espn', capabilities: FULL, coverageNote: null,
    providerKeys: { espn: 'nba-development' },
    seasonStyle: 'cross-year', priority: 7, requires: espnOn,
  },
  {
    id: 'fiba-world-cup', name: 'FIBA Basketball World Cup', shortName: 'FIBA WC', category: 'fiba', region: 'International', gender: 'men',
    periodFormat: 'quarters', primaryProvider: 'espn',
    capabilities: { ...FULL, rosters: false, playerStats: false },
    coverageNote: 'Tournament competition: games are only listed during qualifying windows and the finals.',
    providerKeys: { espn: 'fiba' },
    seasonStyle: 'calendar', priority: 8, requires: espnOn,
  },
  {
    id: 'other', name: 'Other leagues', shortName: 'Other', category: 'other', region: 'Worldwide', gender: 'men',
    periodFormat: 'quarters', primaryProvider: 'sportscore',
    capabilities: {
      scores: true, scheduleByDate: false, liveClock: false, periodScores: false,
      boxScore: false, playByPlay: false, standings: false, rosters: false, playerStats: false,
    },
    coverageNote: 'Recent and live scores only, from a rolling window of the latest matches. No box scores or standings are available for free.',
    providerKeys: { sportscore: 'basketball' },
    seasonStyle: 'cross-year', priority: 99, requires: () => env.ENABLE_SPORTSCORE,
  },
];

const BDL_CAPS: CompetitionCapabilities = {
  scores: true, scheduleByDate: true, liveClock: true, periodScores: false,
  boxScore: false, playByPlay: false, standings: false, rosters: false, playerStats: false,
};

/**
 * Effective config after feature flags: with ESPN disabled and a BALLDONTLIE
 * key present, the NBA falls back to BALLDONTLIE's free (schedule-only) data.
 */
export function effectiveConfig(c: CompetitionConfig): CompetitionConfig {
  if (c.id === 'nba' && !env.ENABLE_ESPN) {
    return {
      ...c,
      primaryProvider: 'balldontlie',
      capabilities: BDL_CAPS,
      coverageNote: 'ESPN data is switched off: NBA schedule and scores come from BALLDONTLIE, which has no free box scores or standings.',
    };
  }
  return c;
}

export function enabledCompetitions(now = new Date()): Competition[] {
  return COMPETITIONS.filter((c) => c.requires())
    .map(effectiveConfig)
    .sort((a, b) => a.priority - b.priority)
    .map(({ providerKeys: _pk, seasonStyle, priority: _p, requires: _r, ...rest }) => ({
      ...rest,
      logoUrl: null, // resolved from TheSportsDB/ESPN in Phase 3
      currentSeason: seasonStyle === 'calendar' ? calendarSeasonLabel(now) : crossYearSeasonLabel(now),
    }));
}

export function findCompetition(id: string): CompetitionConfig | undefined {
  const c = COMPETITIONS.find((x) => x.id === id && x.requires());
  return c ? effectiveConfig(c) : undefined;
}

export function enabledConfigs(): CompetitionConfig[] {
  return COMPETITIONS.filter((c) => c.requires())
    .map(effectiveConfig)
    .sort((a, b) => a.priority - b.priority);
}
