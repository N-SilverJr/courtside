import { IN_PROGRESS_STATUSES, type Competition, type CompetitionCapabilities, type Standings } from '@courtside/shared';
import { CalendarX, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ButtonLink } from '@/components/common/Button';
import { EntityLogo } from '@/components/common/EntityLogo';
import { FollowButton } from '@/components/common/FollowButton';
import { MetaFreshness, PartialWarning } from '@/components/common/ResponseMeta';
import { Section } from '@/components/common/Section';
import { Skeleton, SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { TabPanel, Tabs, type TabItem } from '@/components/common/Tabs';
import { GamesByDate } from '@/components/games/GamesByDate';
import { CapabilityList } from '@/components/leagues/CapabilityList';
import { StandingsTable } from '@/components/statistics/StandingsTable';
import { useLeagueSchedule, useStandings } from '@/hooks/useGameDetail';
import { useLeague } from '@/hooks/useLeagues';
import { useNow } from '@/hooks/useNow';
import { ApiError } from '@/services/api';
import { useFavourites } from '@/stores/favouritesStore';
import { useTimezone } from '@/stores/preferencesStore';
import { addDays } from '@/utils/dates';
import { dateKeyInZone } from '@/utils/format';

type TabId = 'overview' | 'fixtures' | 'results' | 'standings' | 'teams';

const TAB_REQUIRES: Record<Exclude<TabId, 'overview'>, keyof CompetitionCapabilities> = {
  fixtures: 'scheduleByDate',
  results: 'scores',
  standings: 'standings',
  teams: 'standings', // team list comes from the official table
};

const WINDOW_DAYS = 7;

function useRange(direction: 'past' | 'future') {
  const tz = useTimezone();
  const now = useNow(5 * 60_000);
  const today = dateKeyInZone(new Date(now), tz);
  return direction === 'future'
    ? { from: today, to: addDays(today, WINDOW_DAYS - 1), tz }
    : { from: addDays(today, -(WINDOW_DAYS - 1)), to: today, tz };
}

function ScheduleTab({ c, mode }: { c: Competition; mode: 'fixtures' | 'results' }) {
  const r = useRange(mode === 'fixtures' ? 'future' : 'past');
  const q = useLeagueSchedule(c.id, r.from, r.to, r.tz);
  const games = useMemo(
    () =>
      (q.data?.data ?? []).filter((g) =>
        mode === 'fixtures' ? g.status === 'scheduled' || IN_PROGRESS_STATUSES.includes(g.status) || g.status === 'postponed' : g.status === 'finished' || IN_PROGRESS_STATUSES.includes(g.status),
      ),
    [q.data, mode],
  );
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3 text-xs text-court-muted">
        <span>{mode === 'fixtures' ? `Next ${WINDOW_DAYS} days` : `Last ${WINDOW_DAYS} days`}</span>
        <MetaFreshness meta={q.data?.meta} onRefresh={() => q.refetch()} refreshing={q.isFetching} />
      </div>
      <PartialWarning meta={q.data?.meta} />
      {q.isPending && <SkeletonList rows={6} rowClassName="h-14" label="Loading games" />}
      {q.isError && <ErrorState description={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && games.length === 0 && (
        <EmptyState
          icon={CalendarX}
          title={mode === 'fixtures' ? 'No upcoming games in the next week' : 'No results in the last week'}
          description={c.id === 'other' ? 'Only the latest matches from SportScore are available for these leagues.' : 'The competition may be between rounds or out of season.'}
          action={<ButtonLink to="/scores" size="sm">Browse all scores</ButtonLink>}
        />
      )}
      {games.length > 0 && <GamesByDate games={games} newestFirst={mode === 'results'} />}
    </div>
  );
}

function StandingsError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  if (error instanceof ApiError && error.status === 404) {
    return <EmptyState title="Standings not available" description={error.message} />;
  }
  return <ErrorState title="Standings could not be loaded" description={error.message} onRetry={onRetry} />;
}

function TeamsTab({ standings }: { standings: Standings }) {
  const teams = standings.groups.flatMap((g) => g.rows.map((r) => ({ ...r.team, group: g.name })));
  const unique = [...new Map(teams.map((t) => [t.id, t])).values()].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      <p className="mb-3 text-xs text-court-muted">{unique.length} teams in the current {standings.competition.shortName} table.</p>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {unique.map((t) => (
          <li key={t.id}>
            <Link to={`/teams/${encodeURIComponent(t.id)}`} className="flex items-center gap-3 border border-court-border bg-court-bg-2 px-3 py-2.5 transition-colors hover:border-court-border-strong hover:bg-court-card">
              <EntityLogo src={t.logoUrl} name={t.name} size="md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{t.name}</span>
                <span className="block truncate text-2xs text-court-faint">{t.group}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LeaguePage() {
  const { id } = useParams();
  const q = useLeague(id);
  const [tab, setTab] = useState<TabId>('overview');
  const c = q.data?.data;
  const standings = useStandings(id, Boolean(c?.capabilities.standings) && (tab === 'standings' || tab === 'teams' || tab === 'overview'));
  const favTeams = useFavourites((s) => s.items);
  const highlight = useMemo(() => favTeams.filter((i) => i.kind === 'team').map((i) => i.id), [favTeams]);

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full max-w-md" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (q.isError || !c) {
    if (q.error instanceof ApiError && q.error.status === 404) {
      return <EmptyState title="Competition not found" description="This competition is not available on CourtSide." action={<ButtonLink to="/leagues" size="sm">Browse leagues</ButtonLink>} />;
    }
    return <ErrorState description={q.error?.message} onRetry={() => q.refetch()} />;
  }

  const tabs: TabItem<TabId>[] = [
    { id: 'overview', label: 'Overview' },
    ...(Object.keys(TAB_REQUIRES) as Array<Exclude<TabId, 'overview'>>).map((t) => ({
      id: t,
      label: t[0].toUpperCase() + t.slice(1),
      disabled: !c.capabilities[TAB_REQUIRES[t]],
      hint: 'Not available for this competition from free data sources',
    })),
  ];

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-court-muted">
        <Link to="/leagues" className="hover:text-court-text hover:underline">Leagues</Link>
        <span className="mx-1.5 text-court-faint">/</span>
        <span className="text-court-text">{c.shortName}</span>
      </nav>

      <header className="mb-4 flex flex-wrap items-center gap-4">
        <EntityLogo src={c.logoUrl} name={c.shortName} size="xl" />
        <div className="min-w-0 flex-1">
          <h1 className="display text-2xl font-bold leading-tight sm:text-[1.75rem]">{c.name}</h1>
          <p className="text-sm text-court-muted">
            {c.region} · {c.gender === 'women' ? "Women's" : "Men's"} · Season {c.currentSeason ?? 'unknown'}
          </p>
        </div>
        <FollowButton kind="league" id={c.id} name={c.name} imageUrl={c.logoUrl} variant="button" />
      </header>

      <Tabs id="league-tabs" label={`${c.shortName} sections`} items={tabs} value={tab} onChange={setTab} />

      <TabPanel tabsId="league-tabs" id={tab}>
        {tab === 'overview' && (
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-8">
              <Section title="Data coverage">
                <CapabilityList capabilities={c.capabilities} />
                {c.coverageNote && (
                  <p className="mt-4 flex gap-2 border-l-2 border-court-sky bg-court-sky/5 px-3 py-2 text-sm text-court-muted">
                    <Info className="mt-0.5 size-4 shrink-0 text-court-sky" aria-hidden />
                    {c.coverageNote}
                  </p>
                )}
                <p className="mt-3 text-xs text-court-faint">
                  Primary source: {c.primaryProvider}. <Link to="/settings/sources" className="text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">About our data</Link>
                </p>
              </Section>
              <Section title="Format">
                <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
                  <dt className="text-court-muted">Periods</dt>
                  <dd>{c.periodFormat === 'halves' ? 'Two halves' : 'Four quarters'}</dd>
                  <dt className="text-court-muted">Season</dt>
                  <dd>{c.currentSeason ?? '—'}</dd>
                  <dt className="text-court-muted">Region</dt>
                  <dd>{c.region}</dd>
                </dl>
              </Section>
            </div>
            {c.capabilities.standings && (
              <Section title="Standings" action={<button type="button" onClick={() => setTab('standings')} className="text-xs font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Full table</button>}>
                {standings.isPending && <SkeletonList rows={6} rowClassName="h-9" label="Loading standings" />}
                {standings.isError && <StandingsError error={standings.error} onRetry={() => standings.refetch()} />}
                {standings.data && <StandingsTable standings={standings.data.data} compact limit={8} highlight={highlight} />}
              </Section>
            )}
          </div>
        )}
        {(tab === 'fixtures' || tab === 'results') && <ScheduleTab key={tab} c={c} mode={tab} />}
        {tab === 'standings' && (
          <>
            {standings.isPending && <SkeletonList rows={10} rowClassName="h-9" label="Loading standings" />}
            {standings.isError && <StandingsError error={standings.error} onRetry={() => standings.refetch()} />}
            {standings.data && (
              <>
                <div className="mb-2 flex justify-end"><MetaFreshness meta={standings.data.meta} /></div>
                <StandingsTable standings={standings.data.data} highlight={highlight} />
              </>
            )}
          </>
        )}
        {tab === 'teams' && (
          <>
            {standings.isPending && <SkeletonList rows={6} rowClassName="h-14" label="Loading teams" />}
            {standings.isError && <StandingsError error={standings.error} onRetry={() => standings.refetch()} />}
            {standings.data && <TeamsTab standings={standings.data.data} />}
          </>
        )}
      </TabPanel>
    </div>
  );
}
