import { IN_PROGRESS_STATUSES, type Game, type NewsArticle } from '@courtside/shared';
import { useApiQuery } from './useApiQuery';

/** Poll fast only while something is live; TanStack pauses polling in hidden tabs. */
const pollFor = (games: Game[] | undefined) =>
  games?.some((g) => IN_PROGRESS_STATUSES.includes(g.status) || (g.status === 'scheduled' && Date.parse(g.startTime) - Date.now() < 15 * 60_000 && Date.now() - Date.parse(g.startTime) < 3 * 3_600_000))
    ? 30_000
    : 5 * 60_000;

export function useGames(date: string, tz: string, leagues?: string[]) {
  const qs = new URLSearchParams({ date, tz });
  if (leagues?.length) qs.set('league', leagues.join(','));
  return useApiQuery<Game[]>(['games', date, tz, leagues?.join(',') ?? ''], `/games?${qs}`, {
    staleTime: 15_000,
    refetchInterval: (q) => pollFor(q.state.data?.data),
  });
}

export function useLiveGames() {
  return useApiQuery<Game[]>(['games', 'live'], '/games/live', {
    staleTime: 15_000,
    refetchInterval: (q) => (q.state.data?.data.length ? 30_000 : 2 * 60_000),
  });
}

export type NewsTag = 'nba' | 'wnba' | 'ncaa' | 'europe' | 'international';

export function useNews(tag?: NewsTag, limit = 30) {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (tag) qs.set('tag', tag);
  return useApiQuery<NewsArticle[]>(['news', tag ?? 'all', limit], `/news?${qs}`, { staleTime: 5 * 60_000 });
}
