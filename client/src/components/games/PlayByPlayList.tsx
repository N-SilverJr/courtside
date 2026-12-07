import type { Game, PlayByPlayEvent } from '@courtside/shared';
import { useMemo, useState } from 'react';
import { EntityLogo } from '@/components/common/EntityLogo';
import { Switch } from '@/components/common/Inputs';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { EmptyState } from '@/components/common/States';
import { cn } from '@/utils/cn';
import { isInProgress, periodLabel } from '@/utils/gameStatus';

/** Chronological play-by-play exactly as supplied by the provider. */
export function PlayByPlayList({ events, game, format }: { events: PlayByPlayEvent[]; game: Game; format: 'quarters' | 'halves' }) {
  const periods = useMemo(() => [...new Set(events.map((e) => e.period))].filter((p) => p > 0).sort((a, b) => a - b), [events]);
  const [period, setPeriod] = useState<string>('all');
  const [scoringOnly, setScoringOnly] = useState(false);
  const [latestFirst, setLatestFirst] = useState(isInProgress(game));

  const teamFor = (id: string | null) => (id === game.home.id ? game.home : id === game.away.id ? game.away : null);
  let list = events.filter((e) => (period === 'all' || String(e.period) === period) && (!scoringOnly || e.scoringPlay));
  if (latestFirst) list = [...list].reverse();

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          label="Filter by period"
          value={period}
          onChange={setPeriod}
          options={[{ value: 'all', label: 'All' }, ...periods.map((p) => ({ value: String(p), label: periodLabel(p, format) }))]}
        />
        <div className="flex gap-4">
          <Switch label="Scoring plays" checked={scoringOnly} onChange={setScoringOnly} />
          <Switch label="Latest first" checked={latestFirst} onChange={setLatestFirst} />
        </div>
      </div>
      {list.length === 0 ? (
        <EmptyState compact title="No plays match these filters" />
      ) : (
        <ol className="border border-court-border bg-court-bg-2">
          {list.map((e) => {
            const team = teamFor(e.teamId);
            return (
              <li key={e.id} className={cn('grid grid-cols-[3.25rem_1.5rem_1fr_auto] items-center gap-2 border-t border-court-border px-3 py-2 text-sm first:border-t-0', e.scoringPlay && 'bg-court-amber/[0.04]')}>
                <span className="text-2xs text-court-faint tabular">
                  {periodLabel(e.period, format)} {e.clock ?? ''}
                </span>
                {team ? <EntityLogo src={team.logoUrl} name={team.name} size="xs" /> : <span />}
                <span className={cn('min-w-0', e.scoringPlay ? 'font-semibold text-court-text' : 'text-court-muted')}>{e.text}</span>
                <span className="text-xs font-semibold tabular text-court-muted">
                  {e.scoringPlay && e.homeScore !== null && e.awayScore !== null ? `${e.homeScore}–${e.awayScore}` : ''}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-2 text-2xs text-court-faint">Scores are shown home–away. Text is as published by the data provider.</p>
    </div>
  );
}
