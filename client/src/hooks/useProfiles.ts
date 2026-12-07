import { IN_PROGRESS_STATUSES, type Game, type PlayerGameLogEntry, type PlayerProfile, type RosterEntry, type SearchResult, type TeamProfile } from '@courtside/shared';
import { useApiQuery } from './useApiQuery';

const enc = encodeURIComponent;

export function useTeamProfile(id: string | undefined) {
  return useApiQuery<TeamProfile>(['team', id], id ? `/teams/${enc(id)}` : null, { staleTime: 10 * 60_000, retry: false });
}

export function useTeamRoster(id: string | undefined, enabled = true) {
  return useApiQuery<RosterEntry[]>(['team-roster', id], id && enabled ? `/teams/${enc(id)}/roster` : null, { staleTime: 30 * 60_000, retry: false });
}

export function useTeamGames(id: string | undefined, enabled = true) {
  return useApiQuery<Game[]>(['team-games', id], id && enabled ? `/teams/${enc(id)}/games` : null, {
    staleTime: 60_000,
    retry: false,
    refetchInterval: (q) => (q.state.data?.data.some((g) => IN_PROGRESS_STATUSES.includes(g.status)) ? 30_000 : false),
  });
}

export function usePlayerProfile(id: string | undefined) {
  return useApiQuery<PlayerProfile>(['player', id], id ? `/players/${enc(id)}` : null, { staleTime: 10 * 60_000, retry: false });
}

export function usePlayerGameLog(id: string | undefined, enabled = true) {
  return useApiQuery<PlayerGameLogEntry[]>(['player-log', id], id && enabled ? `/players/${enc(id)}/gamelog` : null, { staleTime: 10 * 60_000, retry: false });
}

export function useSearch(q: string, tz: string) {
  const term = q.trim();
  return useApiQuery<SearchResult[]>(['search', term.toLowerCase(), tz], term.length >= 2 ? `/search?${new URLSearchParams({ q: term, tz })}` : null, {
    staleTime: 5 * 60_000,
    retry: false,
    placeholderData: (prev) => prev,
  });
}
