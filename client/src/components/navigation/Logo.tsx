import { Link } from 'react-router';
import { cn } from '@/utils/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-7 text-court-amber', className)} aria-hidden>
      <circle cx="32" cy="32" r="19" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M13 32h38M32 13v38" stroke="currentColor" strokeWidth="3.5" />
      <path d="M20 18c6 8 6 20 0 28M44 18c-6 8-6 20 0 28" fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-sm" aria-label="CourtSide home">
      <LogoMark />
      {!compact && (
        <span className="display text-xl font-bold leading-none">
          Court<span className="text-court-amber">Side</span>
        </span>
      )}
    </Link>
  );
}
