import type { ApiMeta, Game, GameTeam } from '@courtside/shared';
import { Link } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { MetaFreshness } from '@/components/common/ResponseMeta';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useNow } from '@/hooks/useNow';
import { useTimezone } from '@/stores/preferencesStore';
import { cn } from '@/utils/cn';
import { formatShortDate, formatTime } from '@/utils/format';
import { displayState } from '@/utils/gameStatus';

function TeamBlock({ team, side, dim }: { team: GameTeam; side: 'home' | 'away'; dim: boolean }) {
  return (
    <Link
      to={`/teams/${encodeURIComponent(team.id)}`}
      className="group flex min-w-0 flex-col items-center gap-2 text-center"
    >
      {/* The losing side is muted with colour, not opacity, so text keeps AA contrast. */}
      <EntityLogo src={team.logoUrl} name={team.name} size="xl" eager className={cn('transition-[transform,opacity] group-hover:scale-105', dim && 'opacity-60 group-hover:opacity-100')} />
      <span className="w-full">
        <span className={cn('block truncate text-sm font-bold sm:text-base', dim && 'text-court-muted')}>
          <span className="sm:hidden">{team.shortName ?? team.name}</span>
          <span className="hidden sm:inline">{team.name}</span>
        </span>
        <span className="block text-2xs uppercase tracking-wider text-court-faint">
          {side === 'home' ? 'Home' : 'Away'}
          {team.record ? ` · ${team.record}` : ''}
        </span>
      </span>
    </Link>
  );
}

/** Broadcast-style scoreboard header for the match centre. */
export function MatchHeader({ game, meta }: { game: Game; meta: ApiMeta | undefined }) {
  const tz = useTimezone();
  const now = useNow(15_000);
  const state = displayState(game, now);
  const isLive = state === 'live' || state === 'break';
  const final = state === 'final';
  const showScore = game.home.score !== null && game.away.score !== null;

  return (
    <header className={cn('mb-5 border bg-court-bg-2', isLive ? 'border-court-live/40' : 'border-court-border')}>
      <div className={cn('h-0.5', isLive ? 'bg-court-live' : 'bg-court-amber')} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-court-border px-4 py-2 text-xs">
        <Link to={game.competition.id === 'other' ? '/leagues' : `/leagues/${game.competition.id}`} className="flex min-w-0 items-center gap-2 font-semibold text-court-muted hover:text-court-text">
          <EntityLogo src={game.competition.logoUrl} name={game.competition.shortName} size="xs" />
          <span className="truncate">{game.competition.name}</span>
          {game.statusDetail && game.status !== 'live' && <span className="hidden truncate text-court-faint sm:inline">· {game.statusDetail}</span>}
        </Link>
        <MetaFreshness meta={meta} />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 py-5 sm:px-8">
        <TeamBlock team={game.home} side="home" dim={final && game.home.winner === false} />
        <div className="flex flex-col items-center gap-1.5">
          {showScore ? (
            <div className="display flex items-baseline gap-2 text-4xl font-bold tabular sm:text-5xl" aria-label={`${game.home.name} ${game.home.score}, ${game.away.name} ${game.away.score}`}>
              <span className={cn(final && game.home.winner === false && 'text-court-muted')}>{game.home.score}</span>
              <span className="text-2xl text-court-faint">–</span>
              <span className={cn(final && game.away.winner === false && 'text-court-muted')}>{game.away.score}</span>
            </div>
          ) : (
            <div className="display text-3xl font-bold text-court-faint">vs</div>
          )}
          <StatusBadge game={game} className="text-sm" />
          <span className="text-2xs text-court-faint tabular">
            {formatShortDate(game.startTime, tz)} · {game.startTimeConfirmed ? formatTime(game.startTime, tz) : 'Time TBD'}
          </span>
        </div>
        <TeamBlock team={game.away} side="away" dim={final && game.away.winner === false} />
      </div>

      {game.venue && (
        <div className="border-t border-court-border px-4 py-2 text-center text-xs text-court-muted">
          {game.venue.name}
          {game.venue.city ? `, ${game.venue.city}` : ''}
        </div>
      )}
    </header>
  );
}
