import { describe, expect, it } from 'vitest';
import { careerFromSeasons, normalizeAthlete, normalizeGameLog, normalizeRoster, normalizeSeasonAverages, normalizeTeam, normalizeTeamSchedule, normalizeTeamStats } from '../src/services/sports/espnProfilesService';
import { normalizeElPlayerSeason, normalizeElRoster, normalizeElTeamStats, personCode } from '../src/services/sports/euroleagueProfilesService';
import { matches, normalize, parseEspnSearch } from '../src/services/sports/searchService';
import { comp, fixture, src } from './helpers';

const nba = comp('nba');

describe('ESPN team profile (recorded Utah Jazz)', () => {
  const t = normalizeTeam(nba, fixture('espn-team.json'), { data: fixture('espn-team-stats.json'), source: src() }, src());
  it('maps identity, record, venue and colour', () => {
    expect(t.team).toMatchObject({ id: 'espn:nba:26', name: 'Utah Jazz', location: 'Utah', foundedYear: null });
    expect(t.team.venue).toMatch(/Delta Center/);
    expect(t.team.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(t.record).toMatch(/^\d+-\d+$/);
  });
  it('season stats are published values, games played > 0', () => {
    expect(t.stats.available).toBe(true);
    if (!t.stats.available) return;
    expect(t.stats.data.gamesPlayed).toBeGreaterThan(0);
    expect(t.stats.data.pointsPerGame).toBeGreaterThan(50);
    expect(t.stats.data.pointsAllowedPerGame).toBeNull(); // not in this payload: never guessed
  });
  it('no stats when games played is 0', () => {
    expect(normalizeTeamStats({ results: { stats: { categories: [{ name: 'general', stats: [{ name: 'gamesPlayed', value: 0 }] }] } } })).toBeNull();
  });
});

describe('ESPN roster and schedule', () => {
  it('roster entries carry jersey, position, size, age and college; sorted by jersey', () => {
    const r = normalizeRoster(nba, fixture('espn-roster.json'));
    expect(r.length).toBe(5);
    expect(r[0].player.id).toMatch(/^espn:nba:\d+$/);
    expect(r.every((p) => p.height && p.position)).toBe(true);
    const nums = r.map((p) => Number(p.jersey)).filter((n) => !Number.isNaN(n));
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
  });
  it('team schedule mixes finished and upcoming games in date order', () => {
    const g = normalizeTeamSchedule(nba, fixture('espn-team-schedule.json'), src());
    expect(g.filter((x) => x.status === 'finished').length).toBe(3);
    expect(g.filter((x) => x.status === 'scheduled').every((x) => x.home.score === null)).toBe(true);
    expect(g.map((x) => x.startTime)).toEqual([...g.map((x) => x.startTime)].sort());
  });
});

describe('ESPN athlete (recorded LeBron James)', () => {
  const statsRaw = fixture('espn-athlete-stats.json');
  const p = normalizeAthlete(nba, fixture('espn-athlete.json'), { data: statsRaw, source: src() }, src());

  it('bio fields, never an ambiguous date of birth', () => {
    expect(p.player).toMatchObject({ id: 'espn:nba:1966', name: 'LeBron James', dateOfBirth: null });
    expect(p.player.age).toBeGreaterThan(30);
    expect(p.draft).toMatch(/Rd 1, Pk 1/);
  });

  it('one averages row per season split, matching the raw count', () => {
    const rows = normalizeSeasonAverages(nba, statsRaw);
    expect(rows.length).toBe(statsRaw.categories.find((c: any) => c.name === 'averages').statistics.length);
    const first = rows[0];
    expect(first.season).toMatch(/^\d{4}-\d{2}$/);
    expect(first.points).toBeGreaterThan(0);
    expect(first.team?.name).toBeTruthy();
  });

  it('career collapses consecutive seasons with the same team', () => {
    const stints = careerFromSeasons(normalizeSeasonAverages(nba, statsRaw));
    expect(stints.length).toBeGreaterThan(1);
    for (let i = 1; i < stints.length; i++) expect(stints[i].team.id).not.toBe(stints[i - 1].team.id);
  });

  it('game log: newest first, regular season only, real per-game lines', () => {
    const raw = fixture('espn-athlete-gamelog.json');
    const log = normalizeGameLog(nba, 'LeBron James', '1966', raw);
    const regular = raw.seasonTypes.filter((s: any) => !/preseason/i.test(s.displayName)).flatMap((s: any) => s.categories.filter((c: any) => c.type === 'event').flatMap((c: any) => c.events)).length;
    expect(log.length).toBe(regular);
    expect(log.map((e) => e.date)).toEqual([...log.map((e) => e.date)].sort().reverse());
    expect(log[0].line.points).toBeTypeOf('number');
    expect(['home', 'away']).toContain(log[0].homeAway);
  });
});

describe('EuroLeague profiles', () => {
  it('roster keeps only current players (drops staff and departed players)', () => {
    const people = fixture('euroleague-people.json');
    const r = normalizeElRoster(people, Date.parse('2026-12-07T12:00:00Z'));
    const departed = people.filter((p: any) => p.type === 'J' && p.endDate && Date.parse(p.endDate) < Date.parse('2026-12-07T12:00:00Z'));
    expect(r.length).toBe(people.filter((p: any) => p.type === 'J').length - departed.length);
    expect(r.every((x) => x.player.id.startsWith('euroleague:person:P'))).toBe(true);
    expect(r.every((x) => !/,/.test(x.player.name))).toBe(true);
  });

  it('player season: percentages from made/attempted (null when nothing attempted)', () => {
    const row = fixture('euroleague-player-stats.json').players[0];
    const s = normalizeElPlayerSeason(comp('euroleague'), 'E2026', row);
    expect(s.gamesPlayed).toBe(row.gamesPlayed);
    if (row.freeThrowsAttempted === 0) expect(s.freeThrowPct).toBeNull(); // feed says "0%"
    const zero = normalizeElPlayerSeason(comp('euroleague'), 'E2026', { ...row, threePointersAttempted: 0, threePointersMade: 0 });
    expect(zero.threePointPct).toBeNull();
  });

  it('team FG% derives exactly from 2PT + 3PT per-game splits', () => {
    const s = normalizeElTeamStats({ team: { code: 'X' }, gamesPlayed: 10, twoPointersMade: 20, twoPointersAttempted: 40, threePointersMade: 10, threePointersAttempted: 30, freeThrowsMade: 15, freeThrowsAttempted: 20 }, 'E2026');
    expect(s.fieldGoalPct).toBe(42.9); // 30/70
    expect(s.threePointPct).toBe(33.3);
    expect(s.freeThrowPct).toBe(75);
  });

  it('box-score ids map to people codes', () => {
    expect(personCode('P009048')).toBe('009048');
  });
});

describe('search', () => {
  it('prefix-matches every word, accent-insensitive', () => {
    expect(matches('leb jam', 'LeBron James')).toBe(true);
    expect(matches('doncic', 'Luka Dončić')).toBe(true);
    expect(matches('james leb', 'LeBron James')).toBe(true);
    expect(matches('bron', 'LeBron James')).toBe(false);
    expect(normalize("  Ze'rik  ONYEMA ")).toBe('ze rik onyema');
  });

  it('keeps only basketball players/teams from ESPN search, mapped to competitions', () => {
    const r = parseEspnSearch(fixture('espn-search.json'), new Set(['nba', 'wnba', 'ncaam', 'ncaaw']));
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => /^espn:(nba|wnba|ncaam|ncaaw):\d+$/.test(x.id))).toBe(true);
    expect(r.find((x) => x.title === 'LeBron James')).toMatchObject({ type: 'player', id: 'espn:nba:1966' });
  });

  it('drops leagues that are switched off', () => {
    const r = parseEspnSearch(fixture('espn-search.json'), new Set(['wnba']));
    expect(r.some((x) => x.id.startsWith('espn:nba:'))).toBe(false);
  });
});
