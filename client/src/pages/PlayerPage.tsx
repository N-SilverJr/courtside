import { decodeId, type PlayerGameLogEntry, type PlayerSeasonAverages } from '@courtside/shared';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ButtonLink } from '@/components/common/Button';
import { DataTable, type Column } from '@/components/common/DataTable';
import { EntityLogo } from '@/components/common/EntityLogo';
import { FollowButton } from '@/components/common/FollowButton';
import { Section } from '@/components/common/Section';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Skeleton, SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { TabPanel, Tabs, type TabItem } from '@/components/common/Tabs';
import type { ChartPoint } from '@/components/statistics/charts';
import { StatTiles } from '@/components/statistics/StatTiles';
import { usePlayerGameLog, usePlayerProfile } from '@/hooks/useProfiles';
import { ApiError } from '@/services/api';
import { useTimezone } from '@/stores/preferencesStore';
import { splitText } from '@/utils/boxscore';
import { formatPct100, formatStat } from '@/utils/format';

// Charts (Recharts) load only when a chart tab is opened.
const GameColumns = lazy(() => import('@/components/statistics/charts').then((m) => ({ default: m.GameColumns })));
const SeasonTrend = lazy(() => import('@/components/statistics/charts').then((m) => ({ default: m.SeasonTrend })));
const chartFallback = <Skeleton className="h-[220px] w-full" />;

type TabId = 'overview' | 'stats' | 'log' | 'career';
type SeasonStat = 'points' | 'rebounds' | 'assists' | 'minutes';
type GameStat = 'points' | 'rebounds' | 'assists';

const SEASON_STAT_LABEL: Record<SeasonStat, string> = { points: 'Points per game', rebounds: 'Rebounds per game', assists: 'Assists per game', minutes: 'Minutes per game' };
const GAME_STAT_LABEL: Record<GameStat, string> = { points: 'Points', rebounds: 'Rebounds', assists: 'Assists' };
const PROVIDER: Record<string, string> = { espn: 'ESPN', euroleague: 'EuroLeague' };

const SEASON_COLUMNS: Column<PlayerSeasonAverages>[] = [
  { key: 'season', header: 'Season', sticky: true, cell: (r) => <span className="font-semibold">{r.season}</span>, sortValue: (r) => r.season },
  {
    key: 'team',
    header: 'Team',
    cell: (r) => r.team ? (
      <Link to={`/teams/${encodeURIComponent(r.team.id)}`} className="flex items-center gap-1.5 hover:text-court-amber-soft">
        <EntityLogo src={r.team.logoUrl} name={r.team.name} size="xs" />
        {r.team.abbreviation ?? r.team.name}
      </Link>
    ) : '—',
    sortValue: (r) => r.team?.name,
  },
  { key: 'gp', header: 'GP', title: 'Games played', align: 'right', cell: (r) => formatStat(r.gamesPlayed), sortValue: (r) => r.gamesPlayed },
  { key: 'min', header: 'MIN', title: 'Minutes per game', align: 'right', cell: (r) => formatStat(r.minutes, 1), sortValue: (r) => r.minutes },
  { key: 'pts', header: 'PTS', title: 'Points per game', align: 'right', cell: (r) => <b>{formatStat(r.points, 1)}</b>, sortValue: (r) => r.points },
  { key: 'reb', header: 'REB', title: 'Rebounds per game', align: 'right', cell: (r) => formatStat(r.rebounds, 1), sortValue: (r) => r.rebounds },
  { key: 'ast', header: 'AST', title: 'Assists per game', align: 'right', cell: (r) => formatStat(r.assists, 1), sortValue: (r) => r.assists },
  { key: 'stl', header: 'STL', title: 'Steals per game', align: 'right', cell: (r) => formatStat(r.steals, 1), sortValue: (r) => r.steals },
  { key: 'blk', header: 'BLK', title: 'Blocks per game', align: 'right', cell: (r) => formatStat(r.blocks, 1), sortValue: (r) => r.blocks },
  { key: 'to', header: 'TO', title: 'Turnovers per game', align: 'right', cell: (r) => formatStat(r.turnovers, 1), sortValue: (r) => r.turnovers },
  { key: 'fg', header: 'FG%', title: 'Field goal percentage', align: 'right', cell: (r) => formatPct100(r.fieldGoalPct), sortValue: (r) => r.fieldGoalPct },
  { key: '3p', header: '3P%', title: 'Three-point percentage', align: 'right', cell: (r) => formatPct100(r.threePointPct), sortValue: (r) => r.threePointPct },
  { key: 'ft', header: 'FT%', title: 'Free-throw percentage', align: 'right', cell: (r) => formatPct100(r.freeThrowPct), sortValue: (r) => r.freeThrowPct },
];

function useLogColumns(tz: string): Column<PlayerGameLogEntry>[] {
  return useMemo(() => {
    const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: tz });
    return [
      { key: 'date', header: 'Date', sticky: true, cell: (r) => <Link to={`/games/${encodeURIComponent(r.gameId)}`} className="font-semibold hover:text-court-amber-soft">{fmt.format(new Date(r.date))}</Link>, sortValue: (r) => r.date },
      {
        key: 'opp',
        header: 'Opponent',
        cell: (r) => (
          <span className="flex items-center gap-1.5">
            <span className="w-3 text-court-faint">{r.homeAway === 'away' ? '@' : 'vs'}</span>
            <EntityLogo src={r.opponent.logoUrl} name={r.opponent.name} size="xs" />
            {r.opponent.abbreviation ?? r.opponent.name}
          </span>
        ),
        sortValue: (r) => r.opponent.name,
      },
      { key: 'res', header: 'Result', cell: (r) => (r.result ? <span><span className={r.result === 'W' ? 'font-bold text-court-ok' : 'font-bold text-court-muted'}>{r.result}</span> {r.score}</span> : (r.score ?? '—')) },
      { key: 'min', header: 'MIN', align: 'right', cell: (r) => r.line.minutes ?? '—', sortValue: (r) => (r.line.minutes ? Number(r.line.minutes) : null) },
      { key: 'pts', header: 'PTS', align: 'right', cell: (r) => <b>{formatStat(r.line.points)}</b>, sortValue: (r) => r.line.points },
      { key: 'reb', header: 'REB', align: 'right', cell: (r) => formatStat(r.line.rebounds), sortValue: (r) => r.line.rebounds },
      { key: 'ast', header: 'AST', align: 'right', cell: (r) => formatStat(r.line.assists), sortValue: (r) => r.line.assists },
      { key: 'stl', header: 'STL', align: 'right', cell: (r) => formatStat(r.line.steals), sortValue: (r) => r.line.steals },
      { key: 'blk', header: 'BLK', align: 'right', cell: (r) => formatStat(r.line.blocks), sortValue: (r) => r.line.blocks },
      { key: 'to', header: 'TO', align: 'right', cell: (r) => formatStat(r.line.turnovers), sortValue: (r) => r.line.turnovers },
      { key: 'fg', header: 'FG', align: 'right', cell: (r) => splitText(r.line.fieldGoals) },
      { key: '3p', header: '3PT', align: 'right', cell: (r) => splitText(r.line.threePointers) },
      { key: 'ft', header: 'FT', align: 'right', cell: (r) => splitText(r.line.freeThrows) },
    ];
  }, [tz]);
}

function Bio({ rows }: { rows: Array<[string, string | null]> }) {
  const shown = rows.filter(([, v]) => v);
  return (
    <dl className="grid grid-cols-[8rem_1fr] border border-court-border bg-court-bg-2 text-sm">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="border-t border-court-border px-3 py-2 text-court-muted first-of-type:border-t-0">{k}</dt>
          <dd className="border-t border-court-border px-3 py-2 first-of-type:border-t-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function PlayerPage() {
  const { id = '' } = useParams();
  const parsed = decodeId(id);
  const tz = useTimezone();
  const q = usePlayerProfile(parsed ? id : undefined);
  const [tab, setTab] = useState<TabId>('overview');
  const [seasonStat, setSeasonStat] = useState<SeasonStat>('points');
  const [gameStat, setGameStat] = useState<GameStat>('points');
  const hasLog = parsed?.provider === 'espn';
  const log = usePlayerGameLog(parsed ? id : undefined, Boolean(q.data) && hasLog && (tab === 'log' || tab === 'overview'));
  const logColumns = useLogColumns(tz);

  if (!parsed) return <EmptyState title="Not found" description="This link doesn't point to a valid player." action={<ButtonLink to="/search" size="sm">Search players</ButtonLink>} />;
  if (q.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading player">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (q.isError) {
    return q.error instanceof ApiError && q.error.status === 404
      ? <EmptyState title="Player profile not available" description={q.error.message} action={<ButtonLink to="/search" size="sm">Search players</ButtonLink>} />
      : <ErrorState title="This player could not be loaded" description={q.error.message} onRetry={() => q.refetch()} />;
  }

  const p = q.data.data;
  const pl = p.player;
  const seasons = p.seasonAverages.available ? p.seasonAverages.data : [];
  const current = seasons.at(-1);
  const dupSeason = (s: string) => seasons.filter((x) => x.season === s).length > 1;
  const seasonPoints: ChartPoint[] = seasons.map((s, i) => ({
    key: `${s.season}-${i}`,
    label: dupSeason(s.season) ? `${s.season} ${s.team?.abbreviation ?? ''}` : s.season,
    detail: `${s.season}${s.team ? ` · ${s.team.name}` : ''}`,
    value: s[seasonStat] === null ? null : Number((s[seasonStat] as number).toFixed(1)),
  }));
  const logRows = log.data?.data ?? [];
  const dayFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: tz });
  const gamePoints: ChartPoint[] = [...logRows].reverse().map((g) => ({
    key: g.gameId,
    label: dayFmt.format(new Date(g.date)),
    detail: `${dayFmt.format(new Date(g.date))} · ${g.homeAway === 'away' ? '@' : 'vs'} ${g.opponent.abbreviation ?? g.opponent.name}${g.result ? ` · ${g.result} ${g.score ?? ''}` : ''}`,
    value: g.line[gameStat],
  }));

  const tabs: TabItem<TabId>[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'stats', label: 'Statistics', disabled: !p.seasonAverages.available, hint: p.seasonAverages.available ? undefined : p.seasonAverages.reason },
    { id: 'log', label: 'Game log', disabled: !hasLog, hint: hasLog ? undefined : 'The free EuroLeague API does not publish per-player game logs.' },
    { id: 'career', label: 'Career', disabled: !p.career.available, hint: p.career.available ? undefined : p.career.reason },
  ];

  const tiles = current
    ? [
        { label: 'Points', value: formatStat(current.points, 1) },
        { label: 'Rebounds', value: formatStat(current.rebounds, 1) },
        { label: 'Assists', value: formatStat(current.assists, 1) },
        { label: 'Field goal %', value: formatPct100(current.fieldGoalPct) },
        { label: 'Three-point %', value: formatPct100(current.threePointPct) },
        { label: 'Free-throw %', value: formatPct100(current.freeThrowPct) },
        { label: 'Steals', value: formatStat(current.steals, 1) },
        { label: 'Blocks', value: formatStat(current.blocks, 1) },
      ]
    : [];
  const source = p.seasonAverages.available ? (PROVIDER[p.seasonAverages.source.provider] ?? p.seasonAverages.source.provider) : null;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-court-muted">
        {pl.team ? <Link to={`/teams/${encodeURIComponent(pl.team.id)}`} className="hover:text-court-text hover:underline">{pl.team.name}</Link> : <span>Players</span>}
        <span className="mx-1.5 text-court-faint">/</span>
        <span className="text-court-text">{pl.name}</span>
      </nav>

      <header className="mb-4 flex flex-wrap items-center gap-4 border border-court-border bg-court-bg-2 p-4">
        <EntityLogo src={pl.headshotUrl} name={pl.name} size="xl" shape="circle" eager className="bg-court-raised" />
        <div className="min-w-[12rem] flex-1">
          <h1 className="display text-2xl font-bold leading-tight sm:text-[1.75rem]">{pl.name}</h1>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-court-muted">
            {pl.team && (
              <Link to={`/teams/${encodeURIComponent(pl.team.id)}`} className="inline-flex items-center gap-1.5 hover:text-court-text">
                <EntityLogo src={pl.team.logoUrl} name={pl.team.name} size="xs" /> {pl.team.name}
              </Link>
            )}
            {[pl.jersey && `#${pl.jersey}`, pl.position].filter(Boolean).map((x) => <span key={x as string}>· {x}</span>)}
          </p>
        </div>
        <FollowButton kind="player" id={pl.id} name={pl.name} imageUrl={pl.headshotUrl} variant="button" className="max-sm:w-full max-sm:justify-center" />
      </header>

      <Tabs id="player-tabs" label={`${pl.name} sections`} items={tabs} value={tab} onChange={setTab} />

      <TabPanel tabsId="player-tabs" id={tab}>
        {tab === 'overview' && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-8">
              <Section title={current ? `${current.season} averages` : 'Season averages'}>
                {current ? (
                  <>
                    <StatTiles tiles={tiles} />
                    <p className="mt-2 text-2xs text-court-faint">
                      Per game{current.gamesPlayed !== null ? ` over ${current.gamesPlayed} games` : ''}{current.team ? ` for ${current.team.name}` : ''}. Source: {source}.
                    </p>
                  </>
                ) : (
                  <EmptyState compact title="No statistics this season" description={!p.seasonAverages.available ? p.seasonAverages.reason : undefined} />
                )}
              </Section>
              {hasLog && (
                <Section title="Last 5 games" action={logRows.length > 5 ? <button type="button" onClick={() => setTab('log')} className="text-xs font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Full game log</button> : undefined}>
                  {log.isPending && <SkeletonList rows={5} rowClassName="h-9" />}
                  {log.isError && <EmptyState compact title="Game log unavailable" description={log.error.message} />}
                  {log.data && (logRows.length ? <DataTable caption="Last 5 games" columns={logColumns} rows={logRows.slice(0, 5)} rowKey={(r) => r.gameId} minWidth={720} /> : <EmptyState compact title="No games played this season" />)}
                </Section>
              )}
            </div>
            <Section title="Bio">
              <Bio
                rows={[
                  ['Age', pl.age !== null ? String(pl.age) : null],
                  ['Born', pl.dateOfBirth],
                  ['Height', pl.height],
                  ['Weight', pl.weight],
                  ['Nationality', pl.nationality],
                  ['Birthplace', pl.birthPlace],
                  ['College', p.college],
                  ['Draft', p.draft],
                  ['Experience', p.experience],
                  ['Competition', p.competition?.name ?? null],
                ]}
              />
            </Section>
          </div>
        )}

        {tab === 'stats' && p.seasonAverages.available && (
          <div className="space-y-6">
            {seasons.length > 1 && (
              <Section title={`${SEASON_STAT_LABEL[seasonStat]} by season`}>
                <SegmentedControl<SeasonStat>
                  label="Statistic to chart"
                  value={seasonStat}
                  onChange={setSeasonStat}
                  className="mb-3"
                  options={[
                    { value: 'points', label: 'Points' },
                    { value: 'rebounds', label: 'Rebounds' },
                    { value: 'assists', label: 'Assists' },
                    { value: 'minutes', label: 'Minutes' },
                  ]}
                />
                <div className="border border-court-border bg-court-bg-2 p-3">
                  <Suspense fallback={chartFallback}><SeasonTrend data={seasonPoints} statLabel={SEASON_STAT_LABEL[seasonStat]} /></Suspense>
                </div>
                <p className="mt-1 text-2xs text-court-faint">Regular-season per-game averages, {seasons[0].season} to {seasons.at(-1)!.season}. Source: {source}. Exact values in the table below.</p>
              </Section>
            )}
            <Section title="Season averages">
              <DataTable caption="Season averages" columns={SEASON_COLUMNS} rows={[...seasons].reverse()} rowKey={(r) => `${r.season}-${r.team?.id ?? ''}`} minWidth={820} />
            </Section>
          </div>
        )}

        {tab === 'log' && hasLog && (
          <div className="space-y-6">
            {log.isPending && <SkeletonList rows={8} rowClassName="h-9" label="Loading game log" />}
            {log.isError && <EmptyState title="Game log unavailable" description={log.error.message} />}
            {log.data && logRows.length === 0 && <EmptyState title="No games played this season" />}
            {logRows.length > 0 && (
              <>
                <Section title={`${GAME_STAT_LABEL[gameStat]} per game · this season`}>
                  <SegmentedControl<GameStat>
                    label="Statistic to chart"
                    value={gameStat}
                    onChange={setGameStat}
                    className="mb-3"
                    options={[
                      { value: 'points', label: 'Points' },
                      { value: 'rebounds', label: 'Rebounds' },
                      { value: 'assists', label: 'Assists' },
                    ]}
                  />
                  <div className="border border-court-border bg-court-bg-2 p-3">
                    <Suspense fallback={chartFallback}><GameColumns data={gamePoints} statLabel={GAME_STAT_LABEL[gameStat]} /></Suspense>
                  </div>
                  <p className="mt-1 text-2xs text-court-faint">{logRows.length} regular-season and playoff games, oldest to newest. Source: ESPN.</p>
                </Section>
                <Section title="Game log">
                  <DataTable caption="Game log" columns={logColumns} rows={logRows} rowKey={(r) => r.gameId} minWidth={820} />
                </Section>
              </>
            )}
          </div>
        )}

        {tab === 'career' && p.career.available && (
          <ol className="relative space-y-0 border-l-2 border-court-border pl-5">
            {[...p.career.data].reverse().map((s) => (
              <li key={`${s.team.id}-${s.from}`} className="relative py-3">
                <span aria-hidden className="absolute -left-[27px] top-5 size-3 rounded-full border-2 border-court-bg bg-court-amber" />
                <Link to={`/teams/${encodeURIComponent(s.team.id)}`} className="inline-flex items-center gap-3 hover:text-court-amber-soft">
                  <EntityLogo src={s.team.logoUrl} name={s.team.name} size="md" />
                  <span>
                    <span className="block font-semibold">{s.team.name}</span>
                    <span className="block text-xs text-court-muted tabular">{s.from === s.to ? s.from : `${s.from} – ${s.to}`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </TabPanel>
    </div>
  );
}
