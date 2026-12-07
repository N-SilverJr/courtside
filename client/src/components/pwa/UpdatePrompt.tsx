import { RefreshCw, X } from 'lucide-react';
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button, IconButton } from '@/components/common/Button';

/**
 * Registers the service worker. A new version waits until the user chooses
 * to reload, so the app never changes under them mid-game.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for updates hourly while the app stays open.
      if (reg) setInterval(() => void reg.update(), 60 * 60_000);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    const t = setTimeout(() => setOfflineReady(false), 6000);
    return () => clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-sm animate-slide-up items-center gap-3 border border-court-border-strong bg-court-bg-2 px-3 py-2.5 text-sm shadow-2xl shadow-black/50 md:bottom-4 md:right-4 md:left-auto md:mx-0">
      <span className="min-w-0 flex-1">{needRefresh ? 'A new version of CourtSide is available.' : 'CourtSide is ready to work offline.'}</span>
      {needRefresh && (
        <Button size="sm" variant="primary" icon={<RefreshCw className="size-3.5" />} onClick={() => void updateServiceWorker(true)}>
          Reload
        </Button>
      )}
      <IconButton label="Dismiss" onClick={() => { setNeedRefresh(false); setOfflineReady(false); }}>
        <X className="size-4" />
      </IconButton>
    </div>
  );
}
