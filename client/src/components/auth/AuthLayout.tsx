import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/common/States';
import { LogoMark } from '@/components/navigation/Logo';
import { authConfigured } from '@/lib/authConfig';

/** Narrow, centred card for account forms. */
export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  if (!authConfigured) {
    return (
      <div className="py-4 sm:py-10">
        <h1 className="display mb-4 text-center text-2xl font-bold">{title}</h1>
        <EmptyState title="Accounts aren't available" description="This CourtSide server has no account service configured. You can still follow teams on this device." />
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-sm py-4 sm:py-10">
      <div className="border border-court-border bg-court-bg-2">
        <div className="h-0.5 bg-court-amber" />
        <div className="p-5 sm:p-6">
          <LogoMark className="mb-3 size-8" />
          <h1 className="display text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-court-muted">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
      </div>
      {footer && <div className="mt-4 text-center text-sm text-court-muted">{footer}</div>}
      <p className="mt-6 text-center text-2xs text-court-faint">
        <Link to="/" className="hover:text-court-text hover:underline">Continue without an account</Link>
      </p>
    </div>
  );
}

export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-3 border-l-2 border-court-live bg-court-live/5 px-3 py-2 text-sm text-court-text">
      {message}
    </p>
  );
}

export function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs text-court-live">{message}</p> : null;
}

/** Map Supabase auth error messages to plain language. */
export function friendlyAuthError(msg: string | undefined): string {
  if (!msg) return 'Something went wrong. Please try again.';
  if (/invalid login credentials/i.test(msg)) return 'That email and password don’t match an account.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first — check your inbox for the link.';
  if (/already registered|already exists/i.test(msg)) return 'An account with this email already exists. Try signing in.';
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.';
  if (/password should be|weak password/i.test(msg)) return 'Please choose a stronger password (at least 8 characters).';
  return msg;
}
