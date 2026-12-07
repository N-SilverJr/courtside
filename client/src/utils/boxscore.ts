import type { BoxScore, MadeAttempted, PlayerGameLine, TeamGameStats } from '@courtside/shared';

/** Shooting percentage 0–100 from made/attempted; null when nothing attempted or unknown. */
export function pct(ma: MadeAttempted | null | undefined): number | null {
  if (!ma || ma.attempted === 0) return null;
  return (ma.made / ma.attempted) * 100;
}

export function splitText(ma: MadeAttempted | null | undefined): string {
  return ma ? `${ma.made}-${ma.attempted}` : '—';
}

/** "34" / "23:42" → minutes as a number for sorting. */
export function minutesValue(m: string | null): number | null {
  if (!m) return null;
  const parts = m.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return null;
  return parts.length === 2 ? parts[0] + parts[1] / 60 : parts[0];
}

export interface Leader {
  stat: 'points' | 'rebounds' | 'assists';
  label: string;
  line: PlayerGameLine;
  value: number;
}

/** Top scorer / rebounder / passer for one side, from real box-score lines only. */
export function teamLeaders(players: PlayerGameLine[]): Leader[] {
  const out: Leader[] = [];
  for (const [stat, label] of [['points', 'Points'], ['rebounds', 'Rebounds'], ['assists', 'Assists']] as const) {
    const best = players
      .filter((p) => !p.didNotPlay && typeof p[stat] === 'number')
      .sort((a, b) => (b[stat] as number) - (a[stat] as number))[0];
    if (best && (best[stat] as number) > 0) out.push({ stat, label, line: best, value: best[stat] as number });
  }
  return out;
}

export interface StatComparisonRow {
  key: string;
  label: string;
  home: number | null;
  away: number | null;
  /** Display strings */
  homeText: string;
  awayText: string;
  /** For percentages, compare the percentage; for counts, the count. */
  higherIsBetter: boolean;
}

const n = (v: number | null) => (v === null ? '—' : String(v));
const p = (ma: MadeAttempted | null) => {
  const v = pct(ma);
  return v === null ? '—' : `${v.toFixed(1)}%`;
};

/** Side-by-side team stat rows; rows where neither side has data are dropped. */
export function teamComparison(home: TeamGameStats | null, away: TeamGameStats | null): StatComparisonRow[] {
  if (!home || !away) return [];
  const rows: StatComparisonRow[] = [
    { key: 'fg', label: 'Field goal %', home: pct(home.fieldGoals), away: pct(away.fieldGoals), homeText: `${p(home.fieldGoals)} (${splitText(home.fieldGoals)})`, awayText: `${p(away.fieldGoals)} (${splitText(away.fieldGoals)})`, higherIsBetter: true },
    { key: '3p', label: 'Three-point %', home: pct(home.threePointers), away: pct(away.threePointers), homeText: `${p(home.threePointers)} (${splitText(home.threePointers)})`, awayText: `${p(away.threePointers)} (${splitText(away.threePointers)})`, higherIsBetter: true },
    { key: 'ft', label: 'Free-throw %', home: pct(home.freeThrows), away: pct(away.freeThrows), homeText: `${p(home.freeThrows)} (${splitText(home.freeThrows)})`, awayText: `${p(away.freeThrows)} (${splitText(away.freeThrows)})`, higherIsBetter: true },
    { key: 'reb', label: 'Rebounds', home: home.rebounds, away: away.rebounds, homeText: n(home.rebounds), awayText: n(away.rebounds), higherIsBetter: true },
    { key: 'oreb', label: 'Offensive rebounds', home: home.offensiveRebounds, away: away.offensiveRebounds, homeText: n(home.offensiveRebounds), awayText: n(away.offensiveRebounds), higherIsBetter: true },
    { key: 'dreb', label: 'Defensive rebounds', home: home.defensiveRebounds, away: away.defensiveRebounds, homeText: n(home.defensiveRebounds), awayText: n(away.defensiveRebounds), higherIsBetter: true },
    { key: 'ast', label: 'Assists', home: home.assists, away: away.assists, homeText: n(home.assists), awayText: n(away.assists), higherIsBetter: true },
    { key: 'stl', label: 'Steals', home: home.steals, away: away.steals, homeText: n(home.steals), awayText: n(away.steals), higherIsBetter: true },
    { key: 'blk', label: 'Blocks', home: home.blocks, away: away.blocks, homeText: n(home.blocks), awayText: n(away.blocks), higherIsBetter: true },
    { key: 'tov', label: 'Turnovers', home: home.turnovers, away: away.turnovers, homeText: n(home.turnovers), awayText: n(away.turnovers), higherIsBetter: false },
    { key: 'pf', label: 'Personal fouls', home: home.fouls, away: away.fouls, homeText: n(home.fouls), awayText: n(away.fouls), higherIsBetter: false },
  ];
  return rows.filter((r) => r.home !== null || r.away !== null);
}

export function hasPlayers(box: BoxScore): boolean {
  return box.home.players.length > 0 || box.away.players.length > 0;
}
