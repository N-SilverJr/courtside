import { cn } from '@/utils/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-xs bg-court-card', className)} />;
}

/** Stacked skeleton rows for list/table loading states. */
export function SkeletonList({ rows = 4, rowClassName = 'h-12', label = 'Loading' }: { rows?: number; rowClassName?: string; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-px">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={cn('rounded-none', rowClassName)} />
      ))}
    </div>
  );
}
