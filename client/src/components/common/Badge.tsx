import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

type Tone = 'neutral' | 'amber' | 'sky' | 'live' | 'ok' | 'warn';

const tones: Record<Tone, string> = {
  neutral: 'bg-court-raised text-court-muted',
  amber: 'bg-court-amber/15 text-court-amber',
  sky: 'bg-court-sky/15 text-court-sky',
  live: 'bg-court-live/15 text-court-live',
  ok: 'bg-court-ok/15 text-court-ok',
  warn: 'bg-court-warn/15 text-court-warn',
};

export function Badge({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded-xs px-1.5 text-2xs font-bold uppercase tracking-wider',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
