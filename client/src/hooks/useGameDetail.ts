import { IN_PROGRESS_STATUSES, type Game, type GameDetail, type Standings } from '@courtside/shared';
import { useApiQuery } from './useApiQuery';

/** Match centre data; polls every 30 s only while the game is in progress. */
export function useGameDetail(id: string | undefined) {
  return useApiQuery<GameDetail>(['game', id], id ? `/games/${encodeURIComponent(id)}` : null, {
    staleTime: 15_000,
    retry: false,
    refetchInterval: (q) => {
      const g = q.state.data?.data.game;
      if (!g) return false;
      if (IN_PROGRESS_STATUSES.includes(g.status)) return 30_000;
      const t = Date.parse(g.startTime);
      return g.status === 'scheduled' && t - Date.now() < 15 * 60_000 ? 60_000 : false;
    },
  });
}

export function useStandings(competitionId: string | undefined, enabled = true) {
  return useApiQuery<Standings>(['standings', competitionId], competitionId && enabled ? `/leagues/${competitionId}/standings` : null, {
    staleTime: 10 * 60_000,
    retry: false,
  });
}

/** Games for a competition across a local-date range (max 14 days). */
export function useLeagueSchedule(competitionId: string | undefined, from: string, to: string, tz: string, enabled = true) {
  const qs = new URLSearchParams({ from, to, tz });
  return useApiQuery<Game[]>(['league-games', competitionId, from, to, tz], competitionId && enabled ? `/leagues/${competitionId}/games?${qs}` : null, {
    staleTime: 60_000,
    refetchInterval: (q) => (q.state.data?.data.some((g) => IN_PROGRESS_STATUSES.includes(g.status)) ? 30_000 : false),
  });
}
