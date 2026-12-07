import type { BoxScore } from '@courtside/shared';
import { EntityLogo } from '@/components/common/EntityLogo';
import { cn } from '@/utils/cn';
import { teamComparison } from '@/utils/boxscore';

/** Mirrored bars comparing team totals. Better side highlighted. */
export function TeamStatsComparison({ box }: { box: BoxScore }) {
  const rows = teamComparison(box.home.totals, box.away.totals);
  if (rows.length === 0) return <p className="text-sm text-court-muted">Team totals were not supplied for this game.</p>;
  return (
    <div className="border border-court-border bg-court-bg-2">
      <div className="flex items-center justify-between border-b border-court-border px-4 py-2 text-xs font-bold">
        <span className="flex items-center gap-2"><EntityLogo src={box.home.team.logoUrl} name={box.home.team.name} size="xs" />{box.home.team.shortName ?? box.home.team.name}</span>
        <span className="flex items-center gap-2">{box.away.team.shortName ?? box.away.team.name}<EntityLogo src={box.away.team.logoUrl} name={box.away.team.name} size="xs" /></span>
      </div>
      <dl>
        {rows.map((r) => {
          const total = (r.home ?? 0) + (r.away ?? 0);
          const hShare = total > 0 ? ((r.home ?? 0) / total) * 100 : 50;
          const homeBetter = r.home !== null && r.away !== null && r.home !== r.away && (r.home > r.away) === r.higherIsBetter;
          const awayBetter = r.home !== null && r.away !== null && r.home !== r.away && !homeBetter;
          return (
            <div key={r.key} className="border-t border-court-border px-4 py-2.5 first:border-t-0">
              <div className="mb-1.5 grid grid-cols-[1fr_auto_1fr] items-baseline gap-3 text-sm tabular">
                <dd className={cn('text-left', homeBetter ? 'font-bold text-court-text' : 'text-court-muted')}>{r.homeText}</dd>
                <dt className="eyebrow text-center">{r.label}</dt>
                <dd className={cn('text-right', awayBetter ? 'font-bold text-court-text' : 'text-court-muted')}>{r.awayText}</dd>
              </div>
              <div aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-court-raised">
                <div className={cn('h-full transition-[width] duration-500', homeBetter ? 'bg-court-amber' : 'bg-court-border-strong')} style={{ width: `${hShare}%` }} />
                <div className={cn('h-full flex-1', awayBetter ? 'bg-court-sky' : 'bg-court-border-strong')} />
              </div>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
