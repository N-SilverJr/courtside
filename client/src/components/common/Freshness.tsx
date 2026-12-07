import { RefreshCw } from 'lucide-react';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { relativeTime } from '@/utils/format';

/** "Updated 2 min ago" data-freshness indicator; amber when stale. */
export function Freshness({
  fetchedAt,
  stale,
  onRefresh,
  refreshing,
  className,
}: {
  fetchedAt: string | null | undefined;
  stale?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  className?: string;
}) {
  const now = useNow(15_000);
  if (!fetchedAt) return null;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs', stale ? 'text-court-warn' : 'text-court-faint', className)}>
      {stale ? 'Showing saved data · ' : 'Updated '}
      {relativeTime(fetchedAt, now)}
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh"
          className="inline-flex size-6 items-center justify-center rounded-xs text-court-muted hover:bg-court-card hover:text-court-text"
        >
          <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
        </button>
      )}
    </span>
  );
}
