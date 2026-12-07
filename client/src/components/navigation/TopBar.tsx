import { Search, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { IconButton } from '@/components/common/Button';
import { useNow } from '@/hooks/useNow';
import { useAuth } from '@/stores/authStore';
import { useTimezone } from '@/stores/preferencesStore';
import { formatLongDate, formatShortDate } from '@/utils/format';
import { Logo } from './Logo';
import { NotificationsButton } from './NotificationsButton';

/** Sticky header: logo (mobile), today's date, search, notifications, profile. */
export function TopBar() {
  const tz = useTimezone();
  const now = useNow(60_000);
  const navigate = useNavigate();
  const today = new Date(now);
  const email = useAuth((s) => (s.status === 'signed-in' ? (s.user?.email ?? null) : null));

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-court-border bg-court-bg/95 px-4 backdrop-blur">
      <div className="md:hidden">
        <Logo />
      </div>
      <time dateTime={today.toISOString()} className="hidden text-sm font-semibold text-court-muted md:block">
        <span className="lg:hidden">{formatShortDate(today, tz)}</span>
        <span className="hidden lg:inline">{formatLongDate(today, tz)}</span>
      </time>

      {/* Desktop: search field affordance that opens the search page */}
      <button
        type="button"
        onClick={() => navigate('/search')}
        className="ml-auto hidden h-9 w-72 items-center gap-2 rounded-sm border border-court-border bg-court-bg-2 px-3 text-sm text-court-faint transition-colors hover:border-court-border-strong lg:flex"
      >
        <Search className="size-4" aria-hidden />
        Search teams, players, leagues
        <kbd className="ml-auto rounded-xs border border-court-border px-1.5 text-2xs text-court-muted">/</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1 lg:ml-0">
        <IconButton label="Search" className="lg:hidden" onClick={() => navigate('/search')}>
          <Search className="size-[18px]" />
        </IconButton>
        <NotificationsButton />
        <Link
          to="/settings"
          aria-label={email ? `Account: ${email}` : 'Profile and settings'}
          title={email ?? 'Profile and settings'}
          className={
            'inline-flex size-9 items-center justify-center rounded-full border text-sm font-bold uppercase transition-colors ' +
            (email ? 'border-court-amber bg-court-amber/10 text-court-amber' : 'border-court-border text-court-muted hover:border-court-border-strong hover:text-court-text')
          }
        >
          {email ? email[0] : <UserRound className="size-4" />}
        </Link>
      </div>
    </header>
  );
}
