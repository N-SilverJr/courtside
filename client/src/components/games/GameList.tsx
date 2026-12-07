import type { Game } from '@courtside/shared';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { GameRow } from './GameRow';

interface Group {
  key: string;
  competitionId: string;
  name: string;
  logoUrl: string | null;
  games: Game[];
}

/** Group games by competition, preserving the server's priority order. */
export function groupByCompetition(games: Game[]): Group[] {
  const groups = new Map<string, Group>();
  for (const g of games) {
    const key = `${g.competition.id}|${g.competition.name}`;
    let grp = groups.get(key);
    if (!grp) {
      grp = { key, competitionId: g.competition.id, name: g.competition.name, logoUrl: g.competition.logoUrl, games: [] };
      groups.set(key, grp);
    }
    grp.games.push(g);
  }
  return [...groups.values()];
}

/** Scores grouped under compact competition headers (FotMob-style). */
export function GameList({ games, limitPerGroup }: { games: Game[]; limitPerGroup?: number }) {
  return (
    <div className="space-y-3">
      {groupByCompetition(games).map((grp) => {
        const shown = limitPerGroup ? grp.games.slice(0, limitPerGroup) : grp.games;
        const linkable = grp.competitionId !== 'other';
        const header = (
          <>
            <EntityLogo src={grp.logoUrl} name={grp.name} size="xs" />
            <span className="min-w-0 flex-1 truncate text-xs font-bold uppercase tracking-wide">{grp.name}</span>
            <span className="text-2xs text-court-faint tabular">{grp.games.length}</span>
            {linkable && <ChevronRight aria-hidden className="size-3.5 text-court-faint" />}
          </>
        );
        return (
          <section key={grp.key} aria-label={grp.name} className="border border-court-border bg-court-bg-2">
            {linkable ? (
              <Link to={`/leagues/${grp.competitionId}`} className="flex h-9 items-center gap-2 border-b border-court-border bg-court-card/50 px-3 transition-colors hover:bg-court-card">
                {header}
              </Link>
            ) : (
              <div className="flex h-9 items-center gap-2 border-b border-court-border bg-court-card/50 px-3">{header}</div>
            )}
            <div>
              {shown.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
