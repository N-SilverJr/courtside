/** Pure calendar-date helpers on "YYYY-MM-DD" keys (timezone-free). */

const RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(v: string | null | undefined): v is string {
  if (!v || !RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function addDays(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Midday UTC Date for a key: safe to format in any timezone without day drift. */
export function keyToDisplayDate(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}
