import { CircleAlert, Clock, type LucideIcon, RefreshCw, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

interface StateProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

/** Neutral empty state: "nothing here (yet)". */
export function EmptyState({ title, description, icon: Icon = SearchX, action, className, compact }: StateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 border border-dashed border-court-border text-center',
        compact ? 'px-4 py-6' : 'px-6 py-12',
        className,
      )}
    >
      <Icon className="size-6 text-court-faint" aria-hidden />
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="max-w-sm text-sm text-court-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Failure state with retry. */
export function ErrorState({ title = 'Could not load this', description, onRetry, className, compact }: Omit<StateProps, 'title'> & { title?: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-2 border border-court-live/30 bg-court-live/5 text-center',
        compact ? 'px-4 py-6' : 'px-6 py-10',
        className,
      )}
    >
      <CircleAlert className="size-6 text-court-live" aria-hidden />
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="max-w-sm text-sm text-court-muted">{description}</p>}
      {onRetry && (
        <Button size="sm" variant="secondary" icon={<RefreshCw className="size-3.5" />} onClick={onRetry} className="mt-1">
          Try again
        </Button>
      )}
    </div>
  );
}

/**
 * A feature whose data connection has not been built yet.
 * Explicit by design: CourtSide never shows mock data as if it were real.
 */
export function PendingFeature({ title, description, className, compact = true }: { title: string; description: string; className?: string; compact?: boolean }) {
  return <EmptyState icon={Clock} title={title} description={description} className={className} compact={compact} />;
}
