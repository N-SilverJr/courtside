import { decodeId, IN_PROGRESS_STATUSES, type TeamSeasonStats } from '@courtside/shared';
import { CalendarX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ButtonLink } from '@/components/common/Button';
import { EntityLogo } from '@/components/common/EntityLogo';
import { FollowButton } from '@/components/common/FollowButton';
import { MetaFreshness } from '@/components/common/ResponseMeta';
import { Section } from '@/components/common/Section';
import { Skeleton, SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { TabPanel, Tabs, type TabItem } from '@/components/common/Tabs';
import { GameRow } from '@/components/games/GameRow';
import { GamesByDate } from '@/components/games/GamesByDate';
import { StandingsTable } from '@/components/statistics/StandingsTable';
import { StatTiles, type Tile } from '@/components/statistics/StatTiles';
import { RosterTable } from '@/components/teams/RosterTable';
import { useStandings } from '@/hooks/useGameDetail';
import { useTeamGames, useTeamProfile, useTeamRoster } from '@/hooks/useProfiles';
import { ApiError } from '@/services/api';
import { formatPct100, formatStat } from '@/utils/format';

type TabId = 'overview' | 'fixtures' | 'results' | 'roster' | 'stats' | 'standings';

const PROVIDER: Record<string, string> = { espn: 'ESPN', euroleague: 'EuroLeague' };

export function teamStatTiles(s: TeamSeasonStats): Tile[] {
  const t: Array<[string, number | null, 'n' | 'p']> = [
    ['Points / game', s.pointsPerGame, 'n'],
    ['Rebounds / game', s.reboundsPerGame, 'n'],
    ['Assists / game', s.assistsPerGame, 'n'],
    ['Field goal %', s.fieldGoalPct, 'p'],
    ['Three-point %', s.threePointPct, 'p'],
    ['Free-throw %', s.freeThrowPct, 'p'],
    ['Steals / game', s.stealsPerGame, 'n'],
    ['Blocks / game', s.blocksPerGame, 'n'],
    ['Turnovers / game', s.turnoversPerGame, 'n'],
    ['Points allowed / game', s.pointsAllowedPerGame, 'n'],
  ];
  return t.filter(([, v]) => v !== null).map(([label, v, kind]) => ({ label, value: kind === 'p' ? formatPct100(v) : formatStat(v, 1) }));
}

function errorView(error: Error, onRetry: () => void, what: string) {
  if (error instanceof ApiError && error.status === 404) {
    return <EmptyState title={`${what} not available`} description={error.message} />;
  }
  return <ErrorState title={`${what} could not be loaded`} description={error.message} onRetry={onRetry} />;
}

export default function TeamPage() {
  const { id = '' } = useParams();
  const valid = decodeId(id) !== null;
  const q = useTeamProfile(valid ? id : undefined);
  const [tab, setTab] = useState<TabId>('overview');
  const loaded = Boolean(q.data);
  const games = useTeamGames(valid ? id : undefined, loaded && tab !== 'roster' && tab !== 'stats' && tab !== 'standings');
  const roster = useTeamRoster(valid ? id : undefined, loaded && tab === 'roster');
  const compId = q.data?.data.team.competition?.id;
  const standings = useStandings(compId, loaded && tab === 'standings');

  const { upcoming, results } = useMemo(() => {
    const all = games.data?.data ?? [];
    return {
      upcoming: all.filter((g) => g.status === 'scheduled' || g.status === 'postponed' || IN_PROGRESS_STATUSES.includes(g.status)),
      results: all.filter((g) => g.status === 'finished').reverse(),
    };
  }, [games.data]);

  if (!valid) return <EmptyState title="Not found" description="This link doesn't point to a valid team." action={<ButtonLink to="/leagues" size="sm">Browse leagues</ButtonLink>} />;
  if (q.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading team">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (q.isError) {
    if (q.error instanceof ApiError && q.error.status === 404) {
      return <EmptyState title="Team profile not available" description={q.error.message} action={<ButtonLink to="/scores" size="sm">Back to scores</ButtonLink>} />;
    }
    return <ErrorState title="This team could not be loaded" description={q.error.message} onRetry={() => q.refetch()} />;
  }

  const p = q.data.data;
  const t = p.team;
  const tabs: TabItem<TabId>[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'fixtures', label: 'Fixtures' },
    { id: 'results', label: 'Results' },
    { id: 'roster', label: 'Roster' },
    { id: 'stats', label: 'Statistics', disabled: !p.stats.available, hint: p.stats.available ? undefined : p.stats.reason },
    { id: 'standings', label: 'Standings' },
  ];
  const highlight = [t.id];
  const groupOfTeam = standings.data?.data.groups.find((g) => g.rows.some((r) => r.team.id === t.id))?.id;

  const gamesState = (list: typeof upcoming, empty: string, newestFirst = false) => (
    <>
      {games.isPending && <SkeletonList rows={6} rowClassName="h-14" label="Loading games" />}
      {games.isError && errorView(games.error, () => games.refetch(), 'Games')}
      {games.data && list.length === 0 && <EmptyState icon={CalendarX} title={empty} />}
      {list.length > 0 && <GamesByDate games={list} newestFirst={newestFirst} />}
    </>
  );

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-court-muted">
        <Link to="/leagues" className="hover:text-court-text hover:underline">Leagues</Link>
        {t.competition && (
          <>
            <span className="mx-1.5 text-court-faint">/</span>
            <Link to={`/leagues/${t.competition.id}`} className="hover:text-court-text hover:underline">{t.competition.shortName}</Link>
          </>
        )}
        <span className="mx-1.5 text-court-faint">/</span>
        <span className="text-court-text">{t.shortName ?? t.name}</span>
      </nav>

      <header className="relative mb-4 overflow-hidden border border-court-border bg-court-bg-2">
        <div className="h-1" style={{ background: t.primaryColor ?? 'var(--color-court-amber)' }} />
        <div className="flex flex-wrap items-center gap-4 p-4">
          <EntityLogo src={t.logoUrl} name={t.name} size="xl" eager />
          <div className="min-w-[12rem] flex-1">
            <h1 className="display text-2xl font-bold leading-tight sm:text-[1.75rem]">{t.name}</h1>
            <p className="text-sm text-court-muted">
              {[t.location, t.venue].filter(Boolean).join(' · ') || 'Location not provided'}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-court-faint">
              {p.record && <span><span className="font-semibold text-court-text tabular">{p.record}</span> record</span>}
              {p.standingSummary && <span>{p.standingSummary}</span>}
              {t.foundedYear && <span>Founded {t.foundedYear}</span>}
            </p>
          </div>
          <FollowButton kind="team" id={t.id} name={t.name} imageUrl={t.logoUrl} variant="button" className="max-sm:w-full max-sm:justify-center" />
        </div>
      </header>

      <Tabs id="team-tabs" label={`${t.name} sections`} items={tabs} value={tab} onChange={setTab} />

      <TabPanel tabsId="team-tabs" id={tab}>
        {tab === 'overview' && (
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-8">
              <Section title="Next game">
                {games.isPending && <SkeletonList rows={1} rowClassName="h-14" />}
                {games.isError && errorView(games.error, () => games.refetch(), 'Games')}
                {games.data && (upcoming[0] ? (
                  <div className="border border-court-border bg-court-bg-2"><GameRow game={upcoming[0]} /></div>
                ) : (
                  <EmptyState compact icon={CalendarX} title="No upcoming games scheduled" />
                ))}
              </Section>
              <Section title="Recent results" action={results.length > 5 ? <button type="button" onClick={() => setTab('results')} className="text-xs font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">All results</button> : undefined}>
                {games.isPending && <SkeletonList rows={5} rowClassName="h-14" />}
                {games.data && (results.length ? (
                  <div className="border border-court-border bg-court-bg-2">
                    {results.slice(0, 5).map((g) => <GameRow key={g.id} game={g} />)}
                  </div>
                ) : (
                  <EmptyState compact icon={CalendarX} title="No results yet this season" />
                ))}
              </Section>
            </div>
            <Section title={p.stats.available ? `Season averages · ${p.stats.data.season ?? ''}` : 'Season averages'}>
              {p.stats.available ? (
                <>
                  <StatTiles tiles={teamStatTiles(p.stats.data).slice(0, 6)} cols={3} />
                  <p className="mt-2 text-2xs text-court-faint">Per game over {p.stats.data.gamesPlayed} games. Published by {PROVIDER[p.stats.source.provider] ?? p.stats.source.provider}.</p>
                </>
              ) : (
                <EmptyState compact title="No team statistics" description={p.stats.reason} />
              )}
            </Section>
          </div>
        )}
        {tab === 'fixtures' && gamesState(upcoming, 'No upcoming games scheduled')}
        {tab === 'results' && gamesState(results, 'No results yet this season', true)}
        {tab === 'roster' && (
          <>
            {roster.isPending && <SkeletonList rows={10} rowClassName="h-11" label="Loading roster" />}
            {roster.isError && errorView(roster.error, () => roster.refetch(), 'Roster')}
            {roster.data && (roster.data.data.length ? (
              <>
                <div className="mb-2 flex justify-end"><MetaFreshness meta={roster.data.meta} /></div>
                <RosterTable roster={roster.data.data} />
              </>
            ) : <EmptyState title="No roster published" />)}
          </>
        )}
        {tab === 'stats' && p.stats.available && (
          <>
            <StatTiles tiles={teamStatTiles(p.stats.data)} />
            <p className="mt-2 text-xs text-court-muted">
              {p.stats.data.season ? `${p.stats.data.season} season` : 'Current season'}, per game over {p.stats.data.gamesPlayed} games. Published by {PROVIDER[p.stats.source.provider] ?? p.stats.source.provider}.
              Statistics the provider doesn't publish are omitted.
            </p>
          </>
        )}
        {tab === 'standings' && (
          <>
            {standings.isPending && <SkeletonList rows={10} rowClassName="h-9" label="Loading standings" />}
            {standings.isError && errorView(standings.error, () => standings.refetch(), 'Standings')}
            {standings.data && <StandingsTable key={groupOfTeam} standings={standings.data.data} highlight={highlight} initialGroup={groupOfTeam} />}
          </>
        )}
      </TabPanel>
    </div>
  );
}
