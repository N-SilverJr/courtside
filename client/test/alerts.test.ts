import type { Game, GameStatus } from '@courtside/shared';
import { describe, expect, it } from 'vitest';
import { DEFAULT_NOTIFICATION_PREFS } from '../src/stores/notificationStore';
import { detectAlerts, type Phase } from '../src/utils/alerts';

const NOW = Date.parse('2026-12-07T20:00:00Z');
const JAZZ = 'espn:nba:26';
const all = { ...DEFAULT_NOTIFICATION_PREFS, game_starting_soon: true, game_started: true, halftime: true, final_score: true };

function game(status: GameStatus, over: Partial<Game> = {}): Game {
  const finished = status === 'finished';
  const scored = status !== 'scheduled';
  return {
    id: 'espn:nba:1', provider: 'espn', competition: { id: 'nba', name: 'NBA', shortName: 'NBA', logoUrl: null }, season: null,
    startTime: '2026-12-07T20:10:00Z', startTimeConfirmed: true, status, statusDetail: null, period: null, periodLabel: null, clock: null,
    home: { id: JAZZ, name: 'Utah Jazz', shortName: 'Jazz', abbreviation: 'UTAH', logoUrl: null, score: scored ? 101 : null, periodScores: null, winner: finished ? true : null, record: null },
    away: { id: 'espn:nba:15', name: 'Milwaukee Bucks', shortName: 'Bucks', abbreviation: 'MIL', logoUrl: null, score: scored ? 99 : null, periodScores: null, winner: finished ? false : null, record: null },
    venue: null, detail: { boxScore: false, playByPlay: false, teamStats: false },
    source: { provider: 'espn', fetchedAt: new Date(NOW).toISOString(), stale: false },
    ...over,
  };
}

const run = (games: Game[], prev: Map<string, Phase>, prefs = all, follow = [JAZZ]) =>
  detectAlerts(games, prev, { followedTeamIds: new Set(follow), prefs, tz: 'UTC', now: NOW });

describe('detectAlerts', () => {
  it('ignores games without followed teams', () => {
    expect(run([game('live')], new Map([['espn:nba:1', 'scheduled']]), all, ['espn:nba:99']).alerts).toEqual([]);
  });

  it('starting soon fires within 15 minutes of a confirmed tip-off', () => {
    expect(run([game('scheduled')], new Map()).alerts.map((a) => a.type)).toEqual(['game_starting_soon']);
    expect(run([game('scheduled', { startTimeConfirmed: false })], new Map()).alerts).toEqual([]);
    expect(run([game('scheduled', { startTime: '2026-12-07T21:00:00Z' })], new Map()).alerts).toEqual([]);
  });

  it('first sighting mid-game raises nothing (no fake "game started")', () => {
    const r = run([game('live')], new Map());
    expect(r.alerts).toEqual([]);
    expect(r.next.get('espn:nba:1')).toBe('live');
  });

  it('observed transitions: started, halftime, final', () => {
    expect(run([game('live')], new Map([['espn:nba:1', 'scheduled']])).alerts.map((a) => a.type)).toEqual(['game_started']);
    expect(run([game('halftime')], new Map([['espn:nba:1', 'live']])).alerts.map((a) => a.type)).toEqual(['halftime']);
    const fin = run([game('finished')], new Map([['espn:nba:1', 'live']])).alerts;
    expect(fin).toEqual([expect.objectContaining({ type: 'final_score', body: 'Jazz 101–99 Bucks', key: 'espn:nba:1:final' })]);
  });

  it('team result replaces final score and speaks from the followed team’s side', () => {
    const r = run([game('finished')], new Map([['espn:nba:1', 'live']]), { ...all, favorite_team_result: true }, ['espn:nba:15']);
    expect(r.alerts).toEqual([expect.objectContaining({ type: 'favorite_team_result', title: 'Bucks lose', body: 'Bucks 99–101 Jazz' })]);
  });

  it('never alerts from stale data', () => {
    const stale = game('halftime', { source: { provider: 'espn', fetchedAt: new Date(NOW - 10 * 60_000).toISOString(), stale: false } });
    expect(run([stale], new Map([['espn:nba:1', 'live']])).alerts).toEqual([]);
  });

  it('respects switched-off types', () => {
    expect(run([game('halftime')], new Map([['espn:nba:1', 'live']]), { ...all, halftime: false }).alerts).toEqual([]);
  });
});
