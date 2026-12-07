import { Settings } from 'lucide-react';
import { useMemo } from 'react';
import { NavLink } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { useFavourites } from '@/stores/favouritesStore';
import { cn } from '@/utils/cn';
import { Logo } from './Logo';
import { NAV_ITEMS } from './navItems';

const linkCls = ({ isActive }: { isActive: boolean }) =>
  cn(
    'group relative flex h-10 items-center gap-3 rounded-sm px-3 text-sm font-semibold transition-colors',
    'md:justify-center md:px-0 lg:justify-start lg:px-3',
    isActive ? 'bg-court-card text-court-text' : 'text-court-muted hover:bg-court-card/60 hover:text-court-text',
  );

/**
 * Desktop/tablet navigation. Tablet (md): icon rail. Desktop (lg): full
 * sidebar with labels and followed leagues shortcut list.
 */
export function Sidebar() {
  const items = useFavourites((s) => s.items);
  const leagues = useMemo(() => items.filter((i) => i.kind === 'league'), [items]);

  return (
    <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-court-border bg-court-bg md:flex md:w-16 lg:w-60">
      <div className="flex h-14 items-center border-b border-court-border px-4 md:justify-center md:px-0 lg:justify-start lg:px-4">
        <span className="lg:hidden"><Logo compact /></span>
        <span className="hidden lg:block"><Logo /></span>
      </div>

      <nav aria-label="Primary" className="flex flex-col gap-0.5 p-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={linkCls} title={label}>
            {({ isActive }) => (
              <>
                <span aria-hidden className={cn('absolute inset-y-2 left-0 w-0.5 rounded-full', isActive ? 'bg-court-amber' : 'bg-transparent')} />
                <Icon className={cn('size-[18px] shrink-0', isActive && 'text-court-amber')} aria-hidden />
                <span className="md:sr-only lg:not-sr-only">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {leagues.length > 0 && (
        <div className="hidden min-h-0 flex-1 overflow-y-auto border-t border-court-border p-2 lg:block">
          <div className="eyebrow px-3 pb-1 pt-2">Following</div>
          {leagues.map((l) => (
            <NavLink key={l.id} to={`/leagues/${l.id}`} className={linkCls}>
              <EntityLogo src={l.imageUrl} name={l.name} size="xs" />
              <span className="truncate font-medium">{l.name}</span>
            </NavLink>
          ))}
        </div>
      )}

      <div className="mt-auto border-t border-court-border p-2">
        <NavLink to="/settings" className={linkCls} title="Settings">
          <Settings className="size-[18px] shrink-0" aria-hidden />
          <span className="md:sr-only lg:not-sr-only">Settings</span>
        </NavLink>
      </div>
    </aside>
  );
}
