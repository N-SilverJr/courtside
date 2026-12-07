import type { ApiMeta } from '@courtside/shared';
import { TriangleAlert } from 'lucide-react';
import { Freshness } from './Freshness';

/** Oldest underlying fetch time across sources, and whether any is stale. */
export function freshnessOf(meta: ApiMeta | undefined): { fetchedAt: string | null; stale: boolean } {
  if (!meta?.sources.length) return { fetchedAt: null, stale: false };
  const oldest = [...meta.sources].sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt))[0];
  return { fetchedAt: oldest.fetchedAt, stale: meta.sources.some((s) => s.stale) };
}

/** Partial-failure warnings for a response (e.g. one provider down). */
export function PartialWarning({ meta }: { meta: ApiMeta | undefined }) {
  if (!meta?.partial || !meta.warnings?.length) return null;
  return (
    <div role="status" className="mb-3 flex items-start gap-2 border-l-2 border-court-warn bg-court-warn/5 px-3 py-2 text-xs text-court-muted">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-court-warn" aria-hidden />
      <span>{meta.warnings.join(' ')} Other results are shown.</span>
    </div>
  );
}

export function MetaFreshness({ meta, onRefresh, refreshing }: { meta: ApiMeta | undefined; onRefresh?: () => void; refreshing?: boolean }) {
  const f = freshnessOf(meta);
  return <Freshness fetchedAt={f.fetchedAt} stale={f.stale} onRefresh={onRefresh} refreshing={refreshing} />;
}
