import type { Game } from '@courtside/shared';
import { describe, expect, it } from 'vitest';
import { displayState, LIVE_STALE_AFTER_MS, periodLabel, statusText } from '../src/utils/gameStatus';

const NOW = Date.parse('2026-12-07T20:00:00Z');
const src = (ageMs = 0, stale = false) => ({ provider: 'espn' as const, fetchedAt: new Date(NOW - ageMs).toISOString(), stale });

type G = Pick<Game, 'status' | 'statusDetail' | 'period' | 'periodLabel' | 'clock' | 'startTime' | 'startTimeConfirmed' | 'source'>;
const g = (over: Partial<G>): G => ({
  status: 'scheduled', statusDetail: null, period: null, periodLabel: null, clock: null,
  startTime: '2026-12-08T00:30:00Z', startTimeConfirmed: true, source: src(), ...over,
});

describe('displayState: never show stale data as live', () => {
  it('fresh live game is live', () => {
    expect(displayState(g({ status: 'live' }), NOW)).toBe('live');
    expect(displayState(g({ status: 'overtime' }), NOW)).toBe('live');
  });
  it('breaks are shown as breaks', () => {
    expect(displayState(g({ status: 'halftime' }), NOW)).toBe('break');
    expect(displayState(g({ status: 'quarter_break' }), NOW)).toBe('break');
  });
  it('server-flagged stale live data is not live', () => {
    expect(displayState(g({ status: 'live', source: src(0, true) }), NOW)).toBe('live-stale');
  });
  it('old cached live data is not live, even if the server did not flag it', () => {
    expect(displayState(g({ status: 'live', source: src(LIVE_STALE_AFTER_MS + 1) }), NOW)).toBe('live-stale');
    expect(displayState(g({ status: 'halftime', source: src(LIVE_STALE_AFTER_MS + 1) }), NOW)).toBe('live-stale');
  });
  it('non-live statuses map directly', () => {
    expect(displayState(g({ status: 'finished' }), NOW)).toBe('final');
    expect(displayState(g({ status: 'postponed' }), NOW)).toBe('postponed');
    expect(displayState(g({ status: 'cancelled' }), NOW)).toBe('cancelled');
    expect(displayState(g({ status: 'unavailable' }), NOW)).toBe('unavailable');
  });
});

describe('statusText', () => {
  it('shows start time in the chosen timezone', () => {
    expect(statusText(g({}), 'Africa/Kigali')).toMatch(/2:30/);
    expect(statusText(g({}), 'America/New_York')).toMatch(/7:30/);
  });
  it('shows TBD for unconfirmed times', () => {
    expect(statusText(g({ startTimeConfirmed: false }), 'UTC')).toBe('TBD');
  });
  it('live shows period and clock only when supplied', () => {
    expect(statusText(g({ status: 'live', periodLabel: 'Q3', clock: '4:32' }), 'UTC')).toBe('Q3 4:32');
    expect(statusText(g({ status: 'live', periodLabel: 'Q3' }), 'UTC')).toBe('Q3');
    expect(statusText(g({ status: 'live' }), 'UTC')).toBe('Live');
  });
  it('finals and overtime finals', () => {
    expect(statusText(g({ status: 'finished', periodLabel: 'Q4' }), 'UTC')).toBe('FT');
    expect(statusText(g({ status: 'finished', periodLabel: 'OT' }), 'UTC')).toBe('FT/OT');
    expect(statusText(g({ status: 'finished', periodLabel: '2OT' }), 'UTC')).toBe('FT/2OT');
  });
  it('breaks', () => {
    expect(statusText(g({ status: 'halftime' }), 'UTC')).toBe('HT');
    expect(statusText(g({ status: 'quarter_break', periodLabel: 'Q1' }), 'UTC')).toBe('End Q1');
  });
});

describe('periodLabel', () => {
  it('quarters, halves and overtimes', () => {
    expect(periodLabel(3, 'quarters')).toBe('Q3');
    expect(periodLabel(5, 'quarters')).toBe('OT');
    expect(periodLabel(6, 'quarters')).toBe('2OT');
    expect(periodLabel(2, 'halves')).toBe('H2');
    expect(periodLabel(3, 'halves')).toBe('OT');
  });
});
