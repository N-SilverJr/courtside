import { NavLink } from 'react-router';
import { cn } from '@/utils/cn';
import { NAV_ITEMS } from './navItems';

/** Mobile bottom tab bar (< md). Large touch targets, safe-area aware. */
export function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-court-border bg-court-bg/95 pb-safe backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {NAV_ITEMS.filter((i) => i.mobile).map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors',
                  isActive ? 'text-court-amber' : 'text-court-muted active:text-court-text',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span aria-hidden className={cn('absolute inset-x-5 top-0 h-0.5', isActive ? 'bg-court-amber' : 'bg-transparent')} />
                  <Icon className="size-5" aria-hidden />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
