import type { Game, GameTeam } from '@courtside/shared';
import { Link } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { displayState } from '@/utils/gameStatus';

function TeamLine({ team, emphasis, showScore }: { team: GameTeam; emphasis: 'win' | 'lose' | 'none'; showScore: boolean }) {
  return (
    <div className="flex h-6 items-center gap-2">
      <EntityLogo src={team.logoUrl} name={team.name} size="xs" />
      <span className={cn('min-w-0 flex-1 truncate text-sm', emphasis === 'lose' ? 'text-court-muted' : 'font-semibold text-court-text')}>
        {team.name}
      </span>
      {showScore && (
        <span className={cn('w-9 text-right text-sm tabular', emphasis === 'lose' ? 'text-court-muted' : 'font-bold text-court-text')}>
          {team.score ?? '–'}
        </span>
      )}
    </div>
  );
}

/**
 * Compact score row (FotMob-style list): status column on the left,
 * two team lines with scores on the right. Whole row links to the match centre.
 */
export function GameRow({ game, className }: { game: Game; className?: string }) {
  const now = useNow(15_000);
  const state = displayState(game, now);
  const showScore = state !== 'scheduled' && state !== 'postponed' && state !== 'cancelled' && game.home.score !== null;
  const final = state === 'final';
  const emph = (t: GameTeam): 'win' | 'lose' | 'none' => (final && t.winner !== null ? (t.winner ? 'win' : 'lose') : 'none');
  const isLive = state === 'live' || state === 'break';

  return (
    <Link
      to={`/games/${encodeURIComponent(game.id)}`}
      className={cn(
        'group relative grid grid-cols-[4.25rem_1fr] items-center gap-3 border-t border-court-border px-3 py-2 transition-colors first:border-t-0 hover:bg-court-card',
        className,
      )}
    >
      {isLive && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-court-live" />}
      <StatusBadge game={game} />
      <div className="min-w-0">
        <TeamLine team={game.home} emphasis={emph(game.home)} showScore={showScore} />
        <TeamLine team={game.away} emphasis={emph(game.away)} showScore={showScore} />
      </div>
    </Link>
  );
}
