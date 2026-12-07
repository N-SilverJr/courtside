import type { CompetitionCapabilities } from '@courtside/shared';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/utils/cn';

export const CAPABILITY_LABELS: Array<[keyof CompetitionCapabilities, string]> = [
  ['scores', 'Scores'],
  ['scheduleByDate', 'Fixtures by date'],
  ['liveClock', 'Live clock'],
  ['periodScores', 'Quarter scores'],
  ['boxScore', 'Box scores'],
  ['playByPlay', 'Play-by-play'],
  ['standings', 'Standings'],
  ['rosters', 'Rosters'],
  ['playerStats', 'Player stats'],
];

/** What data a competition genuinely supports. */
export function CapabilityList({ capabilities, className }: { capabilities: CompetitionCapabilities; className?: string }) {
  return (
    <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3', className)}>
      {CAPABILITY_LABELS.map(([key, label]) => {
        const on = capabilities[key];
        return (
          <li key={key} className={cn('flex items-center gap-2', on ? 'text-court-text' : 'text-court-faint')}>
            {on ? <Check className="size-4 text-court-ok" aria-hidden /> : <Minus className="size-4" aria-hidden />}
            <span>{label}</span>
            <span className="sr-only">{on ? 'available' : 'not available'}</span>
          </li>
        );
      })}
    </ul>
  );
}
