import type { Game, GameTeam } from '@courtside/shared';
import { Link } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { displayState } from '@/utils/gameStatus';

function Side({ team, align, dim }: { team: GameTeam; align: 'left' | 'right'; dim: boolean }) {
  return (
    <div className={cn('flex min-w-0 flex-col items-center gap-1.5 text-center', dim && 'opacity-60')}>
      <EntityLogo src={team.logoUrl} name={team.name} size="lg" />
      <span className="w-full truncate text-xs font-semibold" title={team.name}>
        {team.abbreviation ?? team.shortName ?? team.name}
      </span>
      {team.record && <span className="text-2xs text-court-faint tabular">{team.record}</span>}
      <span className="sr-only">{align === 'left' ? 'home' : 'away'}</span>
    </div>
  );
}

/** Featured game tile for the Home "Live now" strip. Live games get a red top rule. */
export function GameCard({ game, className }: { game: Game; className?: string }) {
  const now = useNow(15_000);
  const state = displayState(game, now);
  const isLive = state === 'live' || state === 'break';
  const final = state === 'final';
  const showScore = game.home.score !== null && state !== 'scheduled';

  return (
    <Link
      to={`/games/${encodeURIComponent(game.id)}`}
      className={cn(
        'group block w-64 shrink-0 border bg-court-bg-2 transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-court-card sm:w-72',
        isLive ? 'border-court-live/40' : 'border-court-border hover:border-court-border-strong',
        className,
      )}
    >
      <div className={cn('h-0.5', isLive ? 'bg-court-live' : 'bg-transparent')} />
      <div className="flex items-center justify-between px-3 pt-2">
        <span className="eyebrow truncate">{game.competition.shortName}</span>
        <StatusBadge game={game} />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pb-3 pt-2">
        <Side team={game.home} align="left" dim={final && game.home.winner === false} />
        <div className="display text-center text-3xl font-bold tabular">
          {showScore ? (
            <>
              <span className={cn(final && game.home.winner === false && 'text-court-muted')}>{game.home.score}</span>
              <span className="mx-1 text-court-faint">–</span>
              <span className={cn(final && game.away.winner === false && 'text-court-muted')}>{game.away.score}</span>
            </>
          ) : (
            <span className="text-xl text-court-faint">vs</span>
          )}
        </div>
        <Side team={game.away} align="right" dim={final && game.away.winner === false} />
      </div>
    </Link>
  );
}
