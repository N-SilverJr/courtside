import type { Competition } from '@courtside/shared';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { FollowButton } from '@/components/common/FollowButton';
import { cn } from '@/utils/cn';

/** Row-style competition entry with follow star. */
export function CompetitionRow({ competition: c, className }: { competition: Competition; className?: string }) {
  return (
    <div className={cn('group flex items-center gap-3 border-t border-court-border px-3 py-2.5 transition-colors first:border-t-0 hover:bg-court-card', className)}>
      <Link to={`/leagues/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <EntityLogo src={c.logoUrl} name={c.shortName} size="md" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{c.name}</div>
          <div className="truncate text-xs text-court-muted">
            {c.region} · {c.currentSeason ?? 'Season unknown'}
          </div>
        </div>
      </Link>
      <FollowButton kind="league" id={c.id} name={c.name} imageUrl={c.logoUrl} />
      <ChevronRight aria-hidden className="size-4 text-court-faint transition-transform group-hover:translate-x-0.5" />
    </div>
  );
}

/** Compact tile used in Home "Featured competitions". */
export function CompetitionTile({ competition: c }: { competition: Competition }) {
  return (
    <Link
      to={`/leagues/${c.id}`}
      className="flex items-center gap-2.5 border border-court-border bg-court-bg-2 px-3 py-2.5 transition-colors hover:border-court-border-strong hover:bg-court-card"
    >
      <EntityLogo src={c.logoUrl} name={c.shortName} size="md" />
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold">{c.shortName}</div>
        <div className="truncate text-2xs text-court-muted">{c.region} · {c.currentSeason}</div>
      </div>
    </Link>
  );
}
