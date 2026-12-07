import { describe, expect, it } from 'vitest';
import { liveStatusFromHeader, mightBeLive, normalizeElBox, normalizeElGame, normalizeElPbp, normalizeElStandings } from '../src/services/sports/euroleagueService';
import { comp, fixture, src } from './helpers';

const el = comp('euroleague');
const raw = fixture('euroleague-games.json').data as any[];
const played = raw.filter((g) => g.played);
const future = raw.filter((g) => !g.played);
const NOW = Date.parse('2026-12-07T12:00:00Z');

describe('EuroLeague games', () => {
  it('finished games carry scores, quarter partials and a computed winner', () => {
    for (const g of played) {
      const n = normalizeElGame(el, g, src('euroleague'), null, NOW);
      expect(n.status).toBe('finished');
      expect(n.home.score).toBe(g.local.score);
      expect(n.home.periodScores?.reduce((a, b) => a + b, 0)).toBe(g.local.score);
      expect(n.home.winner).toBe(g.local.score > g.road.score);
      expect(n.id).toBe(`euroleague:${g.season.code}:${g.gameCode}`);
    }
  });

  it('unplayed games never show the API placeholder 0–0', () => {
    const g = future[0];
    const n = normalizeElGame(el, g, src('euroleague'), null, Date.parse(g.utcDate) - 86_400_000);
    expect(n.status).toBe('scheduled');
    expect(n.home.score).toBeNull();
    expect(n.away.score).toBeNull();
    expect(n.home.periodScores).toBeNull();
  });

  it('a long-past unplayed game is "unavailable", not live or final', () => {
    const g = future[0];
    const n = normalizeElGame(el, g, src('euroleague'), null, Date.parse(g.utcDate) + 6 * 3_600_000);
    expect(n.status).toBe('unavailable');
    expect(n.statusDetail).toBe('Awaiting result');
  });

  it('uses the live header for in-progress games', () => {
    const g = future[0];
    const t = Date.parse(g.utcDate) + 30 * 60_000;
    expect(mightBeLive(g, t)).toBe(true);
    const n = normalizeElGame(el, g, src('euroleague'), { Live: true, CodeTeamA: g.local.club.code, ScoreA: '41', ScoreB: '38', Quarter: '2', RemainingPartialTime: '03:12' }, t);
    expect(n).toMatchObject({ status: 'live', periodLabel: 'Q2', clock: '03:12' });
    expect(n.home.score).toBe(41);
    expect(n.away.score).toBe(38);
  });
});

describe('EuroLeague live header', () => {
  it.each([
    [{ Live: false }, null],
    [{ Live: true, Quarter: '3', RemainingPartialTime: '07:01' }, { status: 'live', period: 3, clock: '07:01' }],
    [{ Live: true, Quarter: '2', RemainingPartialTime: '00:00' }, { status: 'halftime', period: 2, clock: null }],
    [{ Live: true, Quarter: '1', RemainingPartialTime: '00:00' }, { status: 'quarter_break', period: 1, clock: null }],
    [{ Live: true, Quarter: '5', RemainingPartialTime: '02:00' }, { status: 'overtime', period: 5, clock: '02:00' }],
  ])('%j', (h, expected) => {
    expect(liveStatusFromHeader(h)).toEqual(expected);
  });
});

describe('EuroLeague box score + play-by-play (recorded game)', () => {
  const box = fixture('euroleague-boxscore.json');
  const pbp = fixture('euroleague-pbp.json');
  const homeCode = box.Stats[0].PlayersStats[0].Team;
  const fake = normalizeElGame(el, { ...played[0], local: { ...played[0].local, club: { ...played[0].local.club, code: homeCode } } }, src('euroleague'), null, NOW);

  it('orients sides by club code and sums 2PT + 3PT into field goals', () => {
    const r = normalizeElBox(fake, homeCode, box, src('euroleague'));
    expect(r.available).toBe(true);
    if (!r.available) return;
    const raw0 = box.Stats[0].PlayersStats.find((p: any) => p.IsPlaying === 1);
    const line = r.data.home.players.find((p) => p.jersey === raw0.Dorsal.trim())!;
    expect(line.fieldGoals).toEqual({ made: raw0.FieldGoalsMade2 + raw0.FieldGoalsMade3, attempted: raw0.FieldGoalsAttempted2 + raw0.FieldGoalsAttempted3 });
    expect(line.player.name).not.toMatch(/,/); // "LAST, FIRST" flipped
    expect(r.data.home.totals?.rebounds).toBe(box.Stats[0].totr.TotalRebounds);
  });

  it('carries scores forward through play-by-play', () => {
    const r = normalizeElPbp(fake, homeCode, pbp, src('euroleague'));
    expect(r.available).toBe(true);
    if (!r.available) return;
    expect(r.data[0].period).toBe(1);
    const scoring = r.data.filter((e) => e.scoringPlay);
    expect(scoring.length).toBeGreaterThan(0);
    expect(scoring.every((e) => e.homeScore !== null && e.awayScore !== null)).toBe(true);
    // running totals never decrease
    for (let i = 1; i < scoring.length; i++) {
      expect(scoring[i].homeScore!).toBeGreaterThanOrEqual(scoring[i - 1].homeScore!);
      expect(scoring[i].awayScore!).toBeGreaterThanOrEqual(scoring[i - 1].awayScore!);
    }
  });
});

describe('EuroLeague standings', () => {
  it('maps the official table', () => {
    const s = normalizeElStandings(el, 'E2026', 15, fixture('euroleague-standings.json').teams, src('euroleague'));
    const rows = s.groups[0].rows;
    expect(rows[0].position).toBe(1);
    expect(rows[0].winPct).toBeCloseTo(rows[0].wins! / rows[0].gamesPlayed!, 1);
    expect(rows[0].pointDifferential).toBe(rows[0].pointsFor! - rows[0].pointsAgainst!);
    expect(rows[0].gamesBehind).toBeNull();
  });
});
