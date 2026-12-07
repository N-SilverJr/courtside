import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { appUrl, enabledProviders, supabase } from '@/lib/supabase';

/** Shown only if the Google provider is switched on in Supabase. */
export function GoogleButton({ onError }: { onError: (m: string) => void }) {
  const q = useQuery({ queryKey: ['auth-providers'], queryFn: enabledProviders, staleTime: 60 * 60_000 });
  const [busy, setBusy] = useState(false);
  if (!q.data?.google || !supabase) return null;
  return (
    <>
      <Button
        className="w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl('/favourites') } });
          if (error) {
            onError(error.message);
            setBusy(false);
          }
        }}
      >
        Continue with Google
      </Button>
      <div className="my-4 flex items-center gap-3 text-2xs uppercase tracking-wider text-court-faint">
        <span className="h-px flex-1 bg-court-border" /> or <span className="h-px flex-1 bg-court-border" />
      </div>
    </>
  );
}
