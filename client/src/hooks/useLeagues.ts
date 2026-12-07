import type { Competition } from '@courtside/shared';
import { useApiQuery } from './useApiQuery';

/** Enabled competitions + capability flags (cheap, cached for 5 minutes). */
export function useLeagues() {
  return useApiQuery<Competition[]>(['leagues'], '/leagues', { staleTime: 5 * 60_000 });
}

export function useLeague(id: string | undefined) {
  return useApiQuery<Competition>(['league', id], id ? `/leagues/${encodeURIComponent(id)}` : null, {
    staleTime: 5 * 60_000,
  });
}
