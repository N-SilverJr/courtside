import type { Game, PlayerGameLine, TeamGameStats } from '@courtside/shared';
import { describe, expect, it } from 'vitest';
import { groupByCompetition } from '../src/components/games/GameList';
import { minutesValue, pct, splitText, teamComparison, teamLeaders } from '../src/utils/boxscore';

const line = (name: string, over: Partial<PlayerGameLine> = {}): PlayerGameLine => ({
  player: { id: `espn:nba:${name}`, name, headshotUrl: null }, jersey: null, position: null, starter: null, didNotPlay: false, dnpReason: null,
  minutes: '20', points: 10, rebounds: 5, offensiveRebounds: null, defensiveRebounds: null, assists: 2, steals: null, blocks: null,
  turnovers: null, fouls: null, plusMinus: null, fieldGoals: null, threePointers: null, freeThrows: null, ...over,
});

describe('shooting helpers', () => {
  it('pct is null when nothing was attempted (not 0%)', () => {
    expect(pct({ made: 0, attempted: 0 })).toBeNull();
    expect(pct(null)).toBeNull();
    expect(pct({ made: 8, attempted: 16 })).toBe(50);
    expect(splitText({ made: 8, attempted: 16 })).toBe('8-16');
    expect(splitText(null)).toBe('—');
  });
  it('minutes parse for both ESPN ("34") and EuroLeague ("23:42") formats', () => {
    expect(minutesValue('34')).toBe(34);
    expect(minutesValue('23:30')).toBe(23.5);
    expect(minutesValue(null)).toBeNull();
    expect(minutesValue('DNP')).toBeNull();
  });
});

describe('teamLeaders', () => {
  it('picks real maxima and ignores DNP / missing values', () => {
    const leaders = teamLeaders([
      line('A', { points: 30, rebounds: 2, assists: 9 }),
      line('B', { points: 12, rebounds: 14, assists: null }),
      line('C', { didNotPlay: true, points: null, rebounds: null, assists: null }),
    ]);
    expect(leaders.map((l) => [l.stat, l.line.player.name, l.value])).toEqual([
      ['points', 'A', 30],
      ['rebounds', 'B', 14],
      ['assists', 'A', 9],
    ]);
  });
  it('omits a category when nobody recorded it', () => {
    expect(teamLeaders([line('A', { assists: 0 })]).map((l) => l.stat)).toEqual(['points', 'rebounds']);
  });
});

describe('teamComparison', () => {
  const t = (over: Partial<TeamGameStats>): TeamGameStats => ({
    team: { id: 'x', name: 'X', shortName: null, abbreviation: null, logoUrl: null },
    fieldGoals: { made: 40, attempted: 85 }, threePointers: null, freeThrows: null, rebounds: 40, offensiveRebounds: null,
    defensiveRebounds: null, assists: 20, steals: null, blocks: null, turnovers: 12, fouls: null, ...over,
  });
  it('drops rows neither team has and formats percentages with splits', () => {
    const rows = teamComparison(t({}), t({ fieldGoals: { made: 30, attempted: 80 } }));
    expect(rows.map((r) => r.key)).toEqual(['fg', 'reb', 'ast', 'tov']);
    expect(rows[0].homeText).toBe('47.1% (40-85)');
  });
  it('turnovers: lower is better', () => {
    expect(teamComparison(t({}), t({})).find((r) => r.key === 'tov')?.higherIsBetter).toBe(false);
  });
});

describe('groupByCompetition', () => {
  it('keeps provider order and splits "other" leagues by name', () => {
    const g = (id: string, comp: string, name = comp) => ({ id, competition: { id: comp, name, shortName: name, logoUrl: null } }) as Game;
    const groups = groupByCompetition([g('1', 'nba'), g('2', 'other', 'Chinese CBA'), g('3', 'nba'), g('4', 'other', 'B.League')]);
    expect(groups.map((x) => [x.name, x.games.length])).toEqual([['nba', 2], ['Chinese CBA', 1], ['B.League', 1]]);
  });
});
