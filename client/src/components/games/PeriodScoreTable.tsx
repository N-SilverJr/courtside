import type { Game } from '@courtside/shared';
import { EntityLogo } from '@/components/common/EntityLogo';
import { cn } from '@/utils/cn';
import { periodLabel } from '@/utils/gameStatus';

/** Score by quarter (or half) with OT columns as supplied. */
export function PeriodScoreTable({ game, format }: { game: Game; format: 'quarters' | 'halves' }) {
  const h = game.home.periodScores;
  const a = game.away.periodScores;
  if (!h || !a) return null;
  const count = Math.max(h.length, a.length);
  const labels = Array.from({ length: count }, (_, i) => periodLabel(i + 1, format));

  const row = (team: Game['home'], scores: number[]) => (
    <tr className="border-t border-court-border">
      <th scope="row" className="sticky left-0 bg-court-bg-2 px-3 py-2 text-left font-semibold">
        <span className="flex items-center gap-2">
          <EntityLogo src={team.logoUrl} name={team.name} size="xs" />
          <span className="truncate">{team.abbreviation ?? team.shortName ?? team.name}</span>
        </span>
      </th>
      {labels.map((l, i) => (
        <td key={l} className="px-2 py-2 text-center text-court-muted">{scores[i] ?? '—'}</td>
      ))}
      <td className={cn('px-3 py-2 text-center font-bold', team.winner === false && 'text-court-muted')}>{team.score ?? '—'}</td>
    </tr>
  );

  return (
    <div className="overflow-x-auto border border-court-border bg-court-bg-2">
      <table className="w-full min-w-[320px] text-sm tabular">
        <caption className="sr-only">Score by {format === 'halves' ? 'half' : 'quarter'}</caption>
        <thead>
          <tr className="eyebrow">
            <th scope="col" className="sticky left-0 bg-court-bg-2 px-3 py-2 text-left font-semibold">Team</th>
            {labels.map((l) => (
              <th key={l} scope="col" className="px-2 py-2 text-center font-semibold">{l}</th>
            ))}
            <th scope="col" className="px-3 py-2 text-center font-semibold text-court-text">T</th>
          </tr>
        </thead>
        <tbody>
          {row(game.home, h)}
          {row(game.away, a)}
        </tbody>
      </table>
    </div>
  );
}
