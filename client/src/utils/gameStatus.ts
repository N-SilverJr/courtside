import { IN_PROGRESS_STATUSES, type Game } from '@courtside/shared';
import { formatTime } from './format';

/** Max age of an in-progress game's data before we stop presenting it as live. */
export const LIVE_STALE_AFTER_MS = 3 * 60_000;

export type DisplayState =
  | 'live' // in progress, fresh: pulsing LIVE treatment
  | 'break' // halftime / quarter break, fresh
  | 'live-stale' // in progress per last data, but data is stale: no live treatment
  | 'scheduled'
  | 'final'
  | 'postponed'
  | 'cancelled'
  | 'unavailable';

export function isInProgress(g: Pick<Game, 'status'>): boolean {
  return IN_PROGRESS_STATUSES.includes(g.status);
}

/**
 * Decide how to present a game. Enforces the rule that stale data is never
 * shown as live: either the server flagged it stale, or it is older than
 * LIVE_STALE_AFTER_MS (e.g. a backgrounded tab showing cached data).
 */
export function displayState(g: Pick<Game, 'status' | 'source'>, now: number = Date.now()): DisplayState {
  if (isInProgress(g)) {
    const age = now - new Date(g.source.fetchedAt).getTime();
    if (g.source.stale || age > LIVE_STALE_AFTER_MS) return 'live-stale';
    return g.status === 'halftime' || g.status === 'quarter_break' ? 'break' : 'live';
  }
  switch (g.status) {
    case 'scheduled':
      return 'scheduled';
    case 'finished':
      return 'final';
    case 'postponed':
      return 'postponed';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'unavailable';
  }
}

/** Short status text for score rows: "Q3 4:32", "HT", "FT", "19:30", "PPD". */
export function statusText(
  g: Pick<Game, 'status' | 'statusDetail' | 'period' | 'periodLabel' | 'clock' | 'startTime' | 'startTimeConfirmed'>,
  timeZone: string,
): string {
  switch (g.status) {
    case 'scheduled':
      return g.startTimeConfirmed ? formatTime(g.startTime, timeZone) : 'TBD';
    case 'live':
    case 'overtime':
      return [g.periodLabel, g.clock].filter(Boolean).join(' ') || 'Live';
    case 'halftime':
      return 'HT';
    case 'quarter_break':
      return g.periodLabel ? `End ${g.periodLabel}` : (g.statusDetail ?? 'Break');
    case 'finished':
      return g.periodLabel && /OT/.test(g.periodLabel) ? `FT/${g.periodLabel}` : 'FT';
    case 'postponed':
      return 'PPD';
    case 'cancelled':
      return 'CANC';
    default:
      return '—';
  }
}

/** Period label for a 1-based period index given the competition format. */
export function periodLabel(period: number, format: 'quarters' | 'halves'): string {
  const regulation = format === 'halves' ? 2 : 4;
  if (period > regulation) {
    const ot = period - regulation;
    return ot === 1 ? 'OT' : `${ot}OT`;
  }
  return format === 'halves' ? `H${period}` : `Q${period}`;
}
