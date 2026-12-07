import { useEffect, useMemo, useRef } from 'react';
import { useGames } from '@/hooks/useGames';
import { useNow } from '@/hooks/useNow';
import { useFavourites } from '@/stores/favouritesStore';
import { useNotifications } from '@/stores/notificationStore';
import { useTimezone } from '@/stores/preferencesStore';
import { detectAlerts, type Phase } from '@/utils/alerts';
import { dateKeyInZone } from '@/utils/format';

/**
 * In-page alert delivery: while CourtSide is open (in any tab), today's games
 * involving followed teams are polled and alerts are raised in the bell
 * panel and, with permission, as browser notifications. Nothing is sent
 * while the app is closed: there is no push server on the free tier.
 */
export function AlertWatcher() {
  const prefs = useNotifications((s) => s.prefs);
  const items = useFavourites((s) => s.items);
  const followedTeamIds = useMemo(() => new Set(items.filter((i) => i.kind === 'team').map((i) => i.id)), [items]);
  const anyOn = Object.entries(prefs).some(([k, v]) => v && k !== 'favorite_player_performance');
  const active = anyOn && followedTeamIds.size > 0;
  return active ? <Watcher followedTeamIds={followedTeamIds} /> : null;
}

function Watcher({ followedTeamIds }: { followedTeamIds: Set<string> }) {
  const tz = useTimezone();
  const now = useNow(60_000);
  const today = dateKeyInZone(new Date(now), tz);
  const q = useGames(today, tz);
  const previous = useRef(new Map<string, Phase>());

  useEffect(() => {
    const games = q.data?.data;
    if (!games) return;
    const { prefs, push } = useNotifications.getState();
    const { alerts, next } = detectAlerts(games, previous.current, { followedTeamIds, prefs, tz, now: Date.now() });
    previous.current = next;
    for (const a of alerts) {
      if (!push(a)) continue; // already delivered
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          const n = new Notification(a.title, { body: a.body, tag: a.key, icon: '/favicon.svg' });
          n.onclick = () => {
            window.focus();
            window.location.assign(`/games/${encodeURIComponent(a.gameId)}`);
          };
        } catch {
          /* some mobile browsers only allow notifications from a service worker */
        }
      }
    }
  }, [q.data, followedTeamIds, tz]);

  return null;
}
