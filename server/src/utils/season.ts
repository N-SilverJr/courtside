/**
 * Season helpers. Northern-hemisphere winter leagues (NBA, NCAA, EuroLeague)
 * span two calendar years and start around Sept/Oct; the WNBA runs May–Oct
 * in a single calendar year.
 */

/** Start year of the current cross-year season (e.g. 2026 for 2026-27). July is the rollover month. */
export function crossYearSeasonStart(date = new Date()): number {
  const y = date.getUTCFullYear();
  return date.getUTCMonth() >= 6 ? y : y - 1;
}

/** "2026-27" style label. */
export function crossYearSeasonLabel(date = new Date()): string {
  const start = crossYearSeasonStart(date);
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** EuroLeague season code: competition letter + start year, e.g. E2026 / U2026. */
export function euroleagueSeasonCode(competition: 'E' | 'U', date = new Date()): string {
  return `${competition}${crossYearSeasonStart(date)}`;
}

/** Single-calendar-year season label (WNBA). */
export function calendarSeasonLabel(date = new Date()): string {
  return String(date.getUTCFullYear());
}
