import { Star } from 'lucide-react';
import { useFavourites, type FavouriteKind } from '@/stores/favouritesStore';
import { cn } from '@/utils/cn';

/** Star toggle to follow a team, player or league (guest: saved on this device). */
export function FollowButton({
  kind,
  id,
  name,
  imageUrl = null,
  variant = 'icon',
  className,
}: {
  kind: FavouriteKind;
  id: string;
  name: string;
  imageUrl?: string | null;
  variant?: 'icon' | 'button';
  className?: string;
}) {
  const following = useFavourites((s) => s.items.some((i) => i.kind === kind && i.id === id));
  const toggle = useFavourites((s) => s.toggle);
  const label = following ? `Unfollow ${name}` : `Follow ${name}`;

  if (variant === 'button') {
    return (
      <button
        type="button"
        aria-pressed={following}
        onClick={() => toggle({ kind, id, name, imageUrl })}
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-sm border px-3 text-xs font-semibold transition-colors',
          following
            ? 'border-court-amber bg-court-amber/10 text-court-amber'
            : 'border-court-border text-court-text hover:border-court-border-strong hover:bg-court-card',
          className,
        )}
      >
        <Star className={cn('size-3.5', following && 'fill-current')} aria-hidden />
        {following ? 'Following' : 'Follow'}
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={following}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault(); // allow use inside links/cards
        e.stopPropagation();
        toggle({ kind, id, name, imageUrl });
      }}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-sm transition-colors',
        following ? 'text-court-amber' : 'text-court-faint hover:bg-court-card hover:text-court-text',
        className,
      )}
    >
      <Star className={cn('size-4 transition-transform', following && 'scale-110 fill-current')} />
    </button>
  );
}
