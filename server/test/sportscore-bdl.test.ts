import { describe, expect, it } from 'vitest';
import { mapBdlStatus, normalizeBdlGame, type BdlGame } from '../src/services/sports/ballDontLieService';
import { isCoveredElsewhere, normalizeSportScore, type SportScoreMatch } from '../src/services/sports/sportScoreService';
import { src } from './helpers';

const m: SportScoreMatch = {
  home: 'Shanxi Loongs', away: 'Beijing Ducks', home_score: '91', away_score: '84', status: 'finished', status_text: 'Finished',
  time: '2026-12-07T11:35:00+00:00', competition: 'Chinese Basketball Association', url: '/basketball/match/beijing-vs-shanxi/',
  home_logo: 'https://example.com/a.png', away_logo: 'http://insecure.example.com/b.png',
};

describe('SportScore', () => {
  it('skips competitions our primary providers cover', () => {
    expect(isCoveredElsewhere('National Basketball Association')).toBe(true);
    expect(isCoveredElsewhere("NCAA Division I Men's Basketball")).toBe(true);
    expect(isCoveredElsewhere('EuroLeague')).toBe(true);
    expect(isCoveredElsewhere('Australian NBL')).toBe(false);
    expect(isCoveredElsewhere('Chinese Basketball Association')).toBe(false);
  });

  it('normalizes a finished match without inventing periods or clocks', () => {
    const g = normalizeSportScore(m, src('sportscore'));
    expect(g).toMatchObject({ status: 'finished', clock: null, period: null, competition: { id: 'other', name: 'Chinese Basketball Association' } });
    expect(g.home).toMatchObject({ score: 91, winner: true, periodScores: null, logoUrl: 'https://example.com/a.png' });
    expect(g.away.logoUrl).toBeNull(); // non-https images are dropped
    expect(g.id).toBe('sportscore:match:beijing-vs-shanxi~2026-12-07');
  });

  it('scheduled matches have null scores even if strings are present', () => {
    const g = normalizeSportScore({ ...m, status: 'notstarted', home_score: '0', away_score: '0' }, src('sportscore'));
    expect(g.status).toBe('scheduled');
    expect(g.home.score).toBeNull();
  });

  it('unknown statuses become "unavailable" with the provider text', () => {
    const g = normalizeSportScore({ ...m, status: 'interrupted', status_text: 'Interrupted' }, src('sportscore'));
    expect(g).toMatchObject({ status: 'unavailable', statusDetail: 'Interrupted' });
  });
});

describe('BALLDONTLIE (doc-shaped payloads; no key available to record live)', () => {
  const team = (id: number, abbr: string) => ({ id, abbreviation: abbr, city: 'C', full_name: `${abbr} Team`, name: abbr });
  const base: BdlGame = { id: 1, date: '2026-12-07', datetime: '2026-12-08T00:30:00Z', season: 2026, status: 'Final', period: 4, time: 'Final', postseason: false, home_team: team(1, 'AAA'), visitor_team: team(2, 'BBB'), home_team_score: 101, visitor_team_score: 99 };

  it.each([
    ['Final', 4, 'finished'],
    ['Halftime', 2, 'halftime'],
    ['3rd Qtr', 3, 'live'],
    ['OT', 5, 'overtime'],
    ['2026-12-08T00:30:00Z', 0, 'scheduled'],
  ] as const)('%s → %s', (status, period, expected) => {
    expect(mapBdlStatus({ status, period })).toBe(expected);
  });

  it('scheduled games have null scores (free tier sends 0)', () => {
    const g = normalizeBdlGame({ ...base, status: '2026-12-08T00:30:00Z', period: 0, home_team_score: 0, visitor_team_score: 0, time: null }, src('balldontlie'));
    expect(g.home.score).toBeNull();
    expect(g.startTime).toBe('2026-12-08T00:30:00.000Z');
  });

  it('final games get winners; no box score claimed', () => {
    const g = normalizeBdlGame(base, src('balldontlie'));
    expect(g.home.winner).toBe(true);
    expect(g.detail).toEqual({ boxScore: false, playByPlay: false, teamStats: false });
  });
});
