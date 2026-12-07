import { IN_PROGRESS_STATUSES, type Game } from '@courtside/shared';
import { CalendarX, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, IconButton } from '@/components/common/Button';
import { MetaFreshness, PartialWarning } from '@/components/common/ResponseMeta';
import { PageHeader } from '@/components/common/Section';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { GameList } from '@/components/games/GameList';
import { useGames } from '@/hooks/useGames';
import { useNow } from '@/hooks/useNow';
import { useTimezone } from '@/stores/preferencesStore';
import { addDays, isDateKey, keyToDisplayDate } from '@/utils/dates';
import { dateKeyInZone, formatShortDate } from '@/utils/format';

type StatusFilter = 'all' | 'live' | 'upcoming' | 'finished';

const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });
const dayMonthFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

const matchesStatus = (g: Game, f: StatusFilter) =>
  f === 'all' ||
  (f === 'live' && IN_PROGRESS_STATUSES.includes(g.status)) ||
  (f === 'upcoming' && g.status === 'scheduled') ||
  (f === 'finished' && g.status === 'finished');

export default function ScoresPage() {
  const tz = useTimezone();
  const now = useNow(60_000);
  const today = dateKeyInZone(new Date(now), tz);
  const [params, setParams] = useSearchParams();
  const raw = params.get('date');
  const date = isDateKey(raw) ? raw : today;
  const [status, setStatus] = useState<StatusFilter>('all');
  const [league, setLeague] = useState('all');
  const q = useGames(date, tz);

  const go = (key: string) => {
    const next = new URLSearchParams(params);
    if (key === today) next.delete('date');
    else next.set('date', key);
    setParams(next, { replace: false });
  };

  /** Shift relative to the URL as it is *now*: router updates are transitions,
   *  so render-time `date` can lag behind rapid clicks. */
  const shift = (delta: number) => {
    const current = new URLSearchParams(window.location.search).get('date');
    go(addDays(isDateKey(current) ? current : today, delta));
  };

  // Reset the competition filter when the day changes.
  useEffect(() => setLeague('all'), [date]);

  // Keep the selected day centred in the scrollable strip (narrow screens).
  const selectedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [date]);

  const games = useMemo(() => q.data?.data ?? [], [q.data]);
  const leagueOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const g of games) if (!seen.has(g.competition.id)) seen.set(g.competition.id, g.competition.id === 'other' ? 'Other' : g.competition.shortName);
    return [{ value: 'all', label: 'All' }, ...[...seen].map(([value, label]) => ({ value, label, count: games.filter((g) => g.competition.id === value).length }))];
  }, [games]);
  const byLeague = games.filter((g) => league === 'all' || g.competition.id === league);
  const shown = byLeague.filter((g) => matchesStatus(g, status));
  const count = (f: StatusFilter) => byLeague.filter((g) => matchesStatus(g, f)).length;

  const strip = [-3, -2, -1, 0, 1, 2, 3].map((d) => addDays(date, d));

  return (
    <div>
      <PageHeader
        title="Scores & fixtures"
        subtitle={
          <>
            Times shown in <span className="font-semibold text-court-text">{tz}</span> ·{' '}
            <Link to="/settings#timezone" className="text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">change</Link>
          </>
        }
        actions={<MetaFreshness meta={q.data?.meta} onRefresh={() => q.refetch()} refreshing={q.isFetching} />}
      />

      {/* Date navigation */}
      <div className="mb-3 flex items-center gap-2">
        <IconButton label="Previous day" onClick={() => shift(-1)}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto" role="group" aria-label="Choose a day">
          {strip.map((k) => {
            const selected = k === date;
            const isToday = k === today;
            return (
              <button
                key={k}
                ref={selected ? selectedRef : undefined}
                type="button"
                onClick={() => go(k)}
                aria-current={selected ? 'date' : undefined}
                className={
                  'flex h-12 min-w-[3.5rem] flex-1 flex-col items-center justify-center rounded-sm border text-xs transition-colors sm:min-w-[4.5rem] ' +
                  (selected
                    ? 'border-court-amber bg-court-amber/10 text-court-amber'
                    : 'border-court-border text-court-muted hover:border-court-border-strong hover:text-court-text')
                }
              >
                <span className="font-bold uppercase tracking-wide">{isToday ? 'Today' : weekdayFmt.format(keyToDisplayDate(k))}</span>
                <span className="tabular">{dayMonthFmt.format(keyToDisplayDate(k))}</span>
              </button>
            );
          })}
        </div>
        <IconButton label="Next day" onClick={() => shift(1)}>
          <ChevronRight className="size-4" />
        </IconButton>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<StatusFilter>
          label="Filter by status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All', count: q.data ? count('all') : undefined },
            { value: 'live', label: 'Live', count: q.data ? count('live') : undefined },
            { value: 'upcoming', label: 'Upcoming', count: q.data ? count('upcoming') : undefined },
            { value: 'finished', label: 'Finished', count: q.data ? count('finished') : undefined },
          ]}
        />
        <div className="flex items-center gap-2">
          <label htmlFor="scores-date" className="sr-only">Pick a date</label>
          <input
            id="scores-date"
            type="date"
            value={date}
            onChange={(e) => isDateKey(e.target.value) && go(e.target.value)}
            className="h-8 rounded-sm border border-court-border bg-court-bg px-2 text-xs text-court-text [color-scheme:dark] hover:border-court-border-strong"
          />
          {date !== today && (
            <Button size="sm" variant="ghost" onClick={() => go(today)}>
              Today
            </Button>
          )}
        </div>
      </div>

      {leagueOptions.length > 2 && (
        <SegmentedControl label="Filter by competition" value={league} onChange={setLeague} options={leagueOptions} className="mb-4" />
      )}

      <PartialWarning meta={q.data?.meta} />

      {q.isPending && <SkeletonList rows={8} rowClassName="h-14" label="Loading games" />}
      {q.isError && <ErrorState title="Scores could not be loaded" description={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && games.length === 0 && (
        <EmptyState
          icon={CalendarX}
          title={`No games on ${formatShortDate(keyToDisplayDate(date), 'UTC')}`}
          description="None of the supported competitions have games scheduled on this day."
        />
      )}
      {q.data && games.length > 0 && shown.length === 0 && (
        <EmptyState
          compact
          title={status === 'live' ? 'No games are live right now' : 'No games match these filters'}
          action={<Button size="sm" onClick={() => { setStatus('all'); setLeague('all'); }}>Show all games</Button>}
        />
      )}
      {shown.length > 0 && <GameList games={shown} />}
    </div>
  );
}
