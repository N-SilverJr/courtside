import { describe, expect, it } from 'vitest';
import { mapEspnStatus, normalizePlayerLine, normalizeScoreboard, normalizeStandings, normalizeSummary } from '../src/services/sports/espnService';
import { comp, fixture, src } from './helpers';

const nba = comp('nba');

describe('ESPN scoreboard (recorded 2026-12-06 NBA)', () => {
  const raw = fixture('espn-nba-scoreboard.json');
  const games = normalizeScoreboard(nba, raw, src());

  it('normalizes every event', () => {
    expect(games).toHaveLength(raw.events.length);
  });

  it('keeps home/away, scores and winners consistent with the raw payload', () => {
    raw.events.forEach((ev: any, i: number) => {
      const g = games[i];
      const home = ev.competitions[0].competitors.find((c: any) => c.homeAway === 'home');
      const away = ev.competitions[0].competitors.find((c: any) => c.homeAway === 'away');
      expect(g.id).toBe(`espn:nba:${ev.id}`);
      expect(g.home.name).toBe(home.team.displayName);
      expect(g.home.score).toBe(Number(home.score));
      expect(g.away.score).toBe(Number(away.score));
      expect(g.home.winner).toBe(home.winner);
      expect(g.status).toBe('finished');
      expect(g.home.periodScores?.reduce((a, b) => a + b, 0)).toBe(g.home.score);
      expect(g.home.logoUrl).toMatch(/^https:\/\//);
      expect(g.clock).toBeNull(); // no clock once finished
      expect(g.detail.boxScore).toBe(true);
    });
  });

  it('labels NCAA men periods as halves', () => {
    const ncaam = comp('ncaam');
    const g = normalizeScoreboard(ncaam, fixture('espn-ncaam-scoreboard.json'), src()).find((x) => x.status === 'finished');
    expect(g?.periodLabel).toMatch(/^(H2|OT|\dOT)$/);
  });
});

describe('ESPN status mapping', () => {
  const s = (name: string, state: 'pre' | 'in' | 'post', period = 1) => mapEspnStatus({ period, type: { name, state } }, nba);
  it.each([
    ['STATUS_SCHEDULED', 'pre', 0, 'scheduled'],
    ['STATUS_IN_PROGRESS', 'in', 3, 'live'],
    ['STATUS_HALFTIME', 'in', 2, 'halftime'],
    ['STATUS_END_PERIOD', 'in', 1, 'quarter_break'],
    ['STATUS_IN_PROGRESS', 'in', 5, 'overtime'],
    ['STATUS_FINAL', 'post', 4, 'finished'],
    ['STATUS_POSTPONED', 'post', 0, 'postponed'],
    ['STATUS_CANCELED', 'pre', 0, 'cancelled'],
  ] as const)('%s/%s period %i → %s', (name, state, period, expected) => {
    expect(s(name, state, period)).toBe(expected);
  });
  it('NCAA men: period 3 is overtime', () => {
    expect(mapEspnStatus({ period: 3, type: { name: 'STATUS_IN_PROGRESS', state: 'in' } }, comp('ncaam'))).toBe('overtime');
  });
});

describe('ESPN summary → match centre', () => {
  const raw = fixture('espn-nba-summary.json');
  const id = raw.header.competitions[0].id;
  const d = normalizeSummary(nba, id, raw, src());

  it('builds both box score sides with players and totals', () => {
    expect(d.boxScore.available).toBe(true);
    if (!d.boxScore.available) return;
    for (const side of ['home', 'away'] as const) {
      const s = d.boxScore.data[side];
      expect(s.players.length).toBeGreaterThan(5);
      expect(s.totals?.fieldGoals?.attempted).toBeGreaterThan(0);
      const pts = s.players.reduce((a, p) => a + (p.points ?? 0), 0);
      expect(pts).toBe(side === 'home' ? d.game.home.score : d.game.away.score);
    }
  });

  it('parses shooting splits and keeps the raw minutes string', () => {
    if (!d.boxScore.available) throw new Error('expected box score');
    const p = d.boxScore.data.away.players.find((x) => !x.didNotPlay)!;
    expect(p.fieldGoals).toEqual(expect.objectContaining({ made: expect.any(Number), attempted: expect.any(Number) }));
    expect(p.minutes).toMatch(/^\d+$/);
  });

  it('includes officials, attendance and play-by-play', () => {
    expect(d.info.officials?.length).toBeGreaterThan(0);
    expect(d.info.attendance).toBeGreaterThan(0);
    expect(d.playByPlay.available).toBe(true);
    if (d.playByPlay.available) expect(d.playByPlay.data[0].period).toBe(1);
  });

  it('DNP players get nulls, never zeros', () => {
    const line = normalizePlayerLine(nba, ['minutes', 'points'], { athlete: { id: '1', displayName: 'X' }, didNotPlay: true, reason: "COACH'S DECISION", stats: [] });
    expect(line).toMatchObject({ didNotPlay: true, dnpReason: "COACH'S DECISION", points: null, minutes: null });
  });

  it('a scheduled game has an explained, unavailable box score', () => {
    const pre = structuredClone(raw);
    pre.header.competitions[0].status = { type: { name: 'STATUS_SCHEDULED', state: 'pre' } };
    pre.boxscore = { teams: [], players: [] };
    pre.plays = [];
    const r = normalizeSummary(nba, id, pre, src());
    expect(r.boxScore).toEqual({ available: false, reason: expect.stringContaining('once the game starts') });
    expect(r.game.home.score).toBeNull();
  });
});

describe('ESPN standings', () => {
  const s = normalizeStandings(nba, fixture('espn-nba-standings.json'), src());
  it('returns both conferences ordered by seed', () => {
    expect(s.kind).toBe('official');
    expect(s.groups.map((g) => g.name)).toEqual(['Eastern Conference', 'Western Conference']);
    for (const g of s.groups) {
      expect(g.rows).toHaveLength(15);
      expect(g.rows.map((r) => r.position)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
      expect(g.rows[0].gamesBehind).toBe(0);
      for (const r of g.rows) expect(r.gamesPlayed).toBe((r.wins ?? 0) + (r.losses ?? 0));
    }
  });
});

describe('ESPN highlights', () => {
  it('links official clips (https only, with duration and thumbnail)', () => {
    const raw = fixture('espn-nba-summary.json');
    const d = normalizeSummary(comp('nba'), raw.header.competitions[0].id, raw, src());
    expect(d.highlights.available).toBe(true);
    if (!d.highlights.available) return;
    expect(d.highlights.data.length).toBe(raw.videos.length);
    for (const h of d.highlights.data) {
      expect(h.url).toMatch(/^https:\/\/www\.espn\.com\//);
      expect(h.publisher).toBe('ESPN');
      expect(h.durationSeconds).toBeGreaterThan(0);
    }
  });
  it('explains when there are none', () => {
    const raw = structuredClone(fixture('espn-nba-summary.json'));
    raw.videos = [];
    const d = normalizeSummary(comp('nba'), raw.header.competitions[0].id, raw, src());
    expect(d.highlights).toEqual({ available: false, reason: expect.stringMatching(/highlights/i) });
  });
});
