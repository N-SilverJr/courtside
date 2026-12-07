import type { ApiSuccess } from '@courtside/shared';
import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiGet } from '@/services/api';
import { useAttributionStore } from '@/stores/attributionStore';

/**
 * useQuery for CourtSide API paths. Registers the response's required
 * attributions while the component is mounted.
 */
export function useApiQuery<T>(
  key: readonly unknown[],
  path: string | null,
  options: Omit<UseQueryOptions<ApiSuccess<T>, Error>, 'queryKey' | 'queryFn'> = {},
) {
  const q = useQuery<ApiSuccess<T>, Error>({
    queryKey: key,
    queryFn: ({ signal }) => apiGet<T>(path!, signal),
    enabled: path !== null && (options.enabled ?? true),
    ...options,
  });

  const attributions = q.data?.meta.attributions;
  const add = useAttributionStore((s) => s.add);
  const release = useAttributionStore((s) => s.release);
  useEffect(() => {
    if (!attributions?.length) return;
    add(attributions);
    return () => release(attributions);
  }, [attributions, add, release]);

  return q;
}
