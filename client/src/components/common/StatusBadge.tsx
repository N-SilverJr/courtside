import type { Game } from '@courtside/shared';
import { useNow } from '@/hooks/useNow';
import { useTimezone } from '@/stores/preferencesStore';
import { cn } from '@/utils/cn';
import { displayState, statusText } from '@/utils/gameStatus';

/** Pulsing dot reserved for genuinely live, fresh data. */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('relative inline-flex size-2', className)}>
      <span className="absolute inset-0 animate-live-pulse rounded-full bg-court-live" />
      <span className="relative inline-flex size-2 rounded-full bg-court-live" />
    </span>
  );
}

/**
 * Game status chip. Live treatment (red + pulse) only for fresh in-progress
 * data; stale in-progress data is shown in grey with "Updates paused".
 */
export function StatusBadge({ game, className }: { game: Game; className?: string }) {
  const now = useNow(15_000);
  const tz = useTimezone();
  const state = displayState(game, now);
  const text = statusText(game, tz);

  if (state === 'live' || state === 'break') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs font-bold text-court-live tabular', className)}>
        {state === 'live' && <LiveDot />}
        <span className="sr-only">Live: </span>
        {text}
      </span>
    );
  }
  if (state === 'live-stale') {
    return (
      <span className={cn('inline-flex flex-col text-xs font-semibold text-court-muted tabular', className)} title="Live updates are paused; showing the last data received.">
        <span>{text}</span>
        <span className="text-2xs font-normal text-court-warn">Updates paused</span>
      </span>
    );
  }
  const tone =
    state === 'final' ? 'text-court-muted font-bold' : state === 'scheduled' ? 'text-court-text font-semibold' : 'text-court-warn font-bold';
  return <span className={cn('text-xs tabular', tone, className)}>{text}</span>;
}
