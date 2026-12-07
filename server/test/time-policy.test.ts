import { describe, expect, it } from 'vitest';
import { displayName, gamesCachePolicy, toInt, toNum } from '../src/services/sports/shared';
import { mergeSources } from '../src/services/sports/sportsDataService';
import { localDayWindow } from '../src/utils/time';

describe('localDayWindow', () => {
  it('Kigali (UTC+2) day starts at 22:00 UTC the day before', () => {
    const w = localDayWindow('2026-12-07', 'Africa/Kigali');
    expect(w.from.toISOString()).toBe('2026-12-06T22:00:00.000Z');
    expect(w.to.toISOString()).toBe('2026-12-07T22:00:00.000Z');
  });
  it('Los Angeles (UTC-8)', () => {
    expect(localDayWindow('2026-12-07', 'America/Los_Angeles').from.toISOString()).toBe('2026-12-07T08:00:00.000Z');
  });
  it('handles a DST change day (23-hour day)', () => {
    const w = localDayWindow('2026-03-08', 'America/New_York');
    expect(w.from.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(w.to.toISOString()).toBe('2026-03-09T04:00:00.000Z');
  });
  it('half-hour offsets (India)', () => {
    expect(localDayWindow('2026-12-07', 'Asia/Kolkata').from.toISOString()).toBe('2026-12-06T18:30:00.000Z');
  });
});

describe('gamesCachePolicy', () => {
  const now = Date.parse('2026-12-07T20:00:00Z');
  const g = (status: any, startTime = '2026-12-07T19:00:00Z') => ({ status, startTime });
  it('short TTL with a short stale window while anything is live', () => {
    expect(gamesCachePolicy([g('finished'), g('live')], now)).toEqual({ ttlMs: 20_000, staleMs: 120_000 });
  });
  it('1-minute TTL when a game is about to start', () => {
    expect(gamesCachePolicy([g('scheduled', '2026-12-07T20:20:00Z')], now).ttlMs).toBe(60_000);
  });
  it('long TTL when every game is final', () => {
    expect(gamesCachePolicy([g('finished'), g('postponed')], now).ttlMs).toBe(6 * 3_600_000);
  });
});

describe('value helpers', () => {
  it('never turn garbage into 0', () => {
    expect(toInt('--')).toBeNull();
    expect(toInt('')).toBeNull();
    expect(toInt('12')).toBe(12);
    expect(toNum('80%')).toBe(80);
    expect(toNum('+132')).toBe(132);
    expect(toNum('')).toBeNull();
  });
  it('flips and title-cases "LAST, FIRST" names only when all caps', () => {
    expect(displayName('MILLER-MCINTYRE, CODI')).toBe('Codi Miller-Mcintyre');
    expect(displayName("O'NEALE, ROYCE")).toBe("Royce O'Neale");
    expect(displayName('LeBron James')).toBe('LeBron James');
  });
  it('mergeSources keeps the oldest fetch and ORs staleness per provider', () => {
    const m = mergeSources([
      { provider: 'espn', fetchedAt: '2026-12-07T10:00:05Z', stale: false },
      { provider: 'espn', fetchedAt: '2026-12-07T10:00:01Z', stale: true },
      { provider: 'euroleague', fetchedAt: '2026-12-07T10:00:03Z', stale: false },
    ]);
    expect(m).toEqual([
      { provider: 'espn', fetchedAt: '2026-12-07T10:00:01Z', stale: true },
      { provider: 'euroleague', fetchedAt: '2026-12-07T10:00:03Z', stale: false },
    ]);
  });
});

import { easternDatesInWindow } from '../src/services/sports/espnService';

describe('easternDatesInWindow', () => {
  it('covers every ESPN (US-Eastern) date overlapping a multi-day local window', () => {
    const w = { from: localDayWindow('2026-12-01', 'Africa/Kigali').from, to: localDayWindow('2026-12-07', 'Africa/Kigali').to };
    // Kigali Dec 1 00:00 = Nov 30 17:00 ET; Dec 7 24:00 = Dec 7 17:00 ET
    expect(easternDatesInWindow(w)).toEqual(['20261130', '20261201', '20261202', '20261203', '20261204', '20261205', '20261206', '20261207']);
  });
  it('a single local day spans one or two ESPN dates', () => {
    expect(easternDatesInWindow(localDayWindow('2026-12-07', 'America/New_York'))).toEqual(['20261207']);
    expect(easternDatesInWindow(localDayWindow('2026-12-07', 'Asia/Tokyo'))).toEqual(['20261206', '20261207']);
  });
});
