import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';

/** Page section with a compact broadcast-style header bar. */
export function Section({
  title,
  id,
  action,
  moreTo,
  moreLabel = 'See all',
  className,
  children,
}: {
  title: string;
  id?: string;
  action?: ReactNode;
  moreTo?: string;
  moreLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  const headingId = id ?? `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={headingId} className={cn('min-w-0', className)}>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3 border-b border-court-border pb-1.5">
        <h2 id={headingId} className="display flex items-center gap-2 text-base font-bold text-court-text">
          <span aria-hidden className="h-3.5 w-1 bg-court-amber" />
          {title}
        </h2>
        <div className="flex items-center gap-2">
          {action}
          {moreTo && (
            <Link to={moreTo} className="inline-flex items-center gap-0.5 text-xs font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">
              {moreLabel}
              <ChevronRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Page title row: compact, not a hero. */
export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h1 className="display truncate text-2xl font-bold leading-tight sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-court-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
