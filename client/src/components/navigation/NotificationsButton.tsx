import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { IconButton } from '@/components/common/Button';
import { useNow } from '@/hooks/useNow';
import { useNotifications } from '@/stores/notificationStore';
import { relativeTime } from '@/utils/format';

/** Bell with the in-app alert history (delivered while CourtSide is open). */
export function NotificationsButton() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const history = useNotifications((s) => s.history);
  const prefs = useNotifications((s) => s.prefs);
  const markAllRead = useNotifications((s) => s.markAllRead);
  const clear = useNotifications((s) => s.clear);
  const now = useNow(60_000);
  const unread = history.filter((h) => !h.read).length;
  const anyOn = Object.values(prefs).some(Boolean);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <IconButton
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        active={open}
        onClick={() => {
          setOpen((o) => !o);
          if (!open) markAllRead();
        }}
      >
        <Bell className="size-[18px]" />
        {unread > 0 && (
          <span aria-hidden className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-court-amber px-1 text-[10px] font-bold leading-4 text-court-bg tabular">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </IconButton>
      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] animate-slide-up border border-court-border bg-court-bg-2 shadow-2xl shadow-black/50">
          <div className="flex items-center justify-between border-b border-court-border px-3 py-2">
            <span className="display text-sm font-bold">Notifications</span>
            {history.length > 0 && <button type="button" onClick={clear} className="text-xs font-semibold text-court-muted hover:text-court-text">Clear</button>}
          </div>
          {history.length === 0 ? (
            <div className="px-3 py-4 text-sm">
              <p className="font-semibold">No notifications yet</p>
              <p className="mt-1 text-court-muted">
                {anyOn
                  ? 'Alerts for teams you follow appear here while CourtSide is open.'
                  : 'Turn on game alerts for the teams you follow in Settings.'}
              </p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {history.map((h) => (
                <li key={h.key} className="border-t border-court-border first:border-t-0">
                  <Link to={`/games/${encodeURIComponent(h.gameId)}`} onClick={() => setOpen(false)} className="block px-3 py-2.5 hover:bg-court-card">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold">{h.title}</span>
                      <time dateTime={h.at} className="shrink-0 text-2xs text-court-faint">{relativeTime(h.at, now)}</time>
                    </span>
                    <span className="block text-xs text-court-muted tabular">{h.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-court-border px-3 py-2">
            <Link to="/settings#notifications" onClick={() => setOpen(false)} className="text-xs font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Notification settings</Link>
          </div>
        </div>
      )}
    </div>
  );
}
