import { CloudOff, LoaderCircle, WifiOff } from 'lucide-react';
import { useConnectivity } from '@/stores/connectivityStore';

/** Says plainly when the data on screen isn't current. */
export function ConnectionBanner() {
  const online = useConnectivity((s) => s.online);
  const saved = useConnectivity((s) => s.servingSavedData);
  const waking = useConnectivity((s) => s.waking);
  if (online && !saved && waking) {
    return (
      <div role="status" className="flex items-center gap-2 border-b border-court-border bg-court-bg-2 px-4 py-1.5 text-xs text-court-muted">
        <LoaderCircle className="size-3.5 shrink-0 animate-spin" aria-hidden />
        <span>Starting the CourtSide server. On the free hosting plan this can take up to a minute after a quiet period.</span>
      </div>
    );
  }
  if (online && !saved) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-court-warn/30 bg-court-warn/10 px-4 py-1.5 text-xs text-court-text">
      {online ? <CloudOff className="size-3.5 shrink-0 text-court-warn" aria-hidden /> : <WifiOff className="size-3.5 shrink-0 text-court-warn" aria-hidden />}
      <span>
        {online ? "Can't reach CourtSide right now" : "You're offline"} — showing saved data from your last visit. Scores may be out of date and are not live.
      </span>
    </div>
  );
}
