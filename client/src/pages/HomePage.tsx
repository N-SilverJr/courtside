import { CalendarClock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MetaFreshness, PartialWarning } from '@/components/common/ResponseMeta';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { Section } from '@/components/common/Section';
import { SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { GameCard } from '@/components/games/GameCard';
import { GameList } from '@/components/games/GameList';
import { CompetitionTile } from '@/components/leagues/CompetitionCard';
import { NewsItem } from '@/components/news/NewsItem';
import { StandingsTable } from '@/components/statistics/StandingsTable';
import { useStandings } from '@/hooks/useGameDetail';
import { useFavourites } from '@/stores/favouritesStore';
import { useGames, useLiveGames, useNews } from '@/hooks/useGames';
import { useLeagues } from '@/hooks/useLeagues';
import { useNow } from '@/hooks/useNow';
import { useTimezone } from '@/stores/preferencesStore';
import { dateKeyInZone } from '@/utils/format';

const TODAY_LIMIT = 6;

export default function HomePage() {
  const tz = useTimezone();
  const now = useNow(60_000);
  const today = dateKeyInZone(new Date(now), tz);
  const leagues = useLeagues();
  const live = useLiveGames();
  const todays = useGames(today, tz);
  const news = useNews(undefined, 6);
  const [filter, setFilter] = useState('all');

  // Quick standings: first followed league that publishes standings, else NBA.
  const favs = useFavourites((st) => st.items);
  const standingsLeague = useMemo(() => {
    const withStandings = new Set((leagues.data?.data ?? []).filter((c) => c.capabilities.standings).map((c) => c.id));
    return favs.find((f) => f.kind === 'league' && withStandings.has(f.id))?.id ?? (withStandings.has('nba') ? 'nba' : [...withStandings][0]);
  }, [favs, leagues.data]);
  const standings = useStandings(standingsLeague, Boolean(standingsLeague));

  const games = useMemo(() => todays.data?.data ?? [], [todays.data]);
  const filterOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const g of games) if (!seen.has(g.competition.id)) seen.set(g.competition.id, g.competition.id === 'other' ? 'Other' : g.competition.shortName);
    return [{ value: 'all', label: 'All' }, ...[...seen].map(([value, label]) => ({ value, label }))];
  }, [games]);
  const filtered = games.filter((g) => filter === 'all' || g.competition.id === filter);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
        <h1 className="sr-only">Home</h1>

        <Section title="Live now" action={<MetaFreshness meta={live.data?.meta} />}>
          {live.isPending && <SkeletonList rows={1} rowClassName="h-36" label="Loading live games" />}
          {live.isError && <ErrorState compact description={live.error.message} onRetry={() => live.refetch()} />}
          {live.data && live.data.data.length === 0 && (
            <EmptyState compact icon={CalendarClock} title="No games are live right now" description="Live games appear here with the current quarter and clock." />
          )}
          {live.data && live.data.data.length > 0 && (
            <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
              {live.data.data.map((g) => (
                <GameCard key={g.id} game={g} className="snap-start" />
              ))}
            </div>
          )}
        </Section>

        <Section title="Today's games" moreTo="/scores" moreLabel="All scores" action={<MetaFreshness meta={todays.data?.meta} />}>
          {filterOptions.length > 2 && <SegmentedControl label="Filter by competition" options={filterOptions} value={filter} onChange={setFilter} className="mb-3" />}
          <PartialWarning meta={todays.data?.meta} />
          {todays.isPending && <SkeletonList rows={6} rowClassName="h-14" label="Loading today's games" />}
          {todays.isError && <ErrorState compact description={todays.error.message} onRetry={() => todays.refetch()} />}
          {todays.data && filtered.length === 0 && <EmptyState compact icon={CalendarClock} title="No games today" description="Check the scores page for other days." />}
          {filtered.length > 0 && <GameList games={filtered} limitPerGroup={TODAY_LIMIT} />}
        </Section>
      </div>

      <div className="min-w-0 space-y-8">
        <Section title="News" moreTo="/news">
          {news.isPending && <SkeletonList rows={4} rowClassName="h-20" label="Loading news" />}
          {news.isError && <ErrorState compact description={news.error.message} onRetry={() => news.refetch()} />}
          {news.data && news.data.data.length === 0 && <EmptyState compact title="No headlines right now" />}
          {news.data && news.data.data.length > 0 && (
            <div className="border border-court-border bg-court-bg-2">
              {news.data.data.slice(0, 5).map((a) => (
                <NewsItem key={a.id} article={a} compact />
              ))}
            </div>
          )}
        </Section>

        <Section title="Competitions" moreTo="/leagues">
          {leagues.isPending && <SkeletonList rows={4} rowClassName="h-14" />}
          {leagues.isError && <ErrorState compact description={leagues.error.message} onRetry={() => leagues.refetch()} />}
          {leagues.data && (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {leagues.data.data
                .filter((c) => c.id !== 'other')
                .slice(0, 6)
                .map((c) => (
                  <CompetitionTile key={c.id} competition={c} />
                ))}
            </div>
          )}
        </Section>

        {standingsLeague && (
          <Section title={standings.data ? `${standings.data.data.competition.shortName} standings` : 'Standings'} moreTo={`/leagues/${standingsLeague}`} moreLabel="Full table">
            {standings.isPending && <SkeletonList rows={6} rowClassName="h-9" label="Loading standings" />}
            {standings.isError && <ErrorState compact description={standings.error.message} onRetry={() => standings.refetch()} />}
            {standings.data && <StandingsTable standings={standings.data.data} compact limit={6} />}
          </Section>
        )}
      </div>
    </div>
  );
}
