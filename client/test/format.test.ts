import { describe, expect, it } from 'vitest';
import { monogram } from '../src/components/common/EntityLogo';
import { addDays, isDateKey } from '../src/utils/dates';
import { dateKeyInZone, formatPct, formatStat, isValidTimezone, relativeTime } from '../src/utils/format';

describe('dates', () => {
  it('validates keys strictly', () => {
    expect(isDateKey('2026-12-07')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2026-12-7')).toBe(false);
    expect(isDateKey(null)).toBe(false);
  });
  it('adds days across month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('computes the local calendar day per timezone', () => {
    const instant = new Date('2026-12-08T02:00:00Z');
    expect(dateKeyInZone(instant, 'America/Los_Angeles')).toBe('2026-12-07');
    expect(dateKeyInZone(instant, 'Africa/Kigali')).toBe('2026-12-08');
  });
  it('validates timezones', () => {
    expect(isValidTimezone('Europe/Madrid')).toBe(true);
    expect(isValidTimezone('Mars/Olympus')).toBe(false);
  });
});

describe('formatting', () => {
  it('relative time', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    expect(relativeTime('2026-12-07T11:59:58Z', now)).toBe('just now');
    expect(relativeTime('2026-12-07T11:57:00Z', now)).toBe('3 min ago');
    expect(relativeTime('2026-12-07T09:00:00Z', now)).toBe('3 h ago');
  });
  it('missing stats render as an em dash, never 0', () => {
    expect(formatStat(null)).toBe('—');
    expect(formatStat(undefined)).toBe('—');
    expect(formatStat(0)).toBe('0');
    expect(formatPct(null)).toBe('—');
    expect(formatPct(0.473)).toBe('47.3%');
    expect(formatPct(47.3)).toBe('47.3%');
  });
  it('monograms', () => {
    expect(monogram('Boston Celtics')).toBe('BC');
    expect(monogram('Real Madrid Baloncesto')).toBe('RB');
    expect(monogram('NBA')).toBe('NB');
    expect(monogram('')).toBe('?');
  });
});
