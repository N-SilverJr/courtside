import type { Favourite, NotificationPreferences, UserPreferences } from '@courtside/shared';
import { authConfigured } from '@/lib/authConfig';
import { useAuth } from '@/stores/authStore';
import { setFavouritesRemote, useFavourites, type FavouriteOp } from '@/stores/favouritesStore';
import { DEFAULT_NOTIFICATION_PREFS, setNotificationsRemote, useNotifications } from '@/stores/notificationStore';
import { setPreferencesRemote, usePreferences } from '@/stores/preferencesStore';
import { apiGet, apiSend } from './api';

/**
 * Account sync. On sign-in: merge this device's guest favourites into the
 * account, then adopt the account's favourites and preferences. While signed
 * in, every change is also saved to the account. On sign-out: account data
 * is removed from this device.
 */

const enc = encodeURIComponent;

async function saveFavourite(op: FavouriteOp): Promise<void> {
  if (op.type === 'add') {
    const { kind, id, name, imageUrl, addedAt } = op.item;
    await apiSend<Favourite[]>('POST', '/user/favorites', { kind, id, name, imageUrl, addedAt });
  } else {
    await apiSend<Favourite[]>('DELETE', `/user/favorites/${op.kind}/${enc(op.id)}`);
  }
}

let syncing: Promise<void> | null = null;

export async function syncOnSignIn(): Promise<void> {
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const local = useFavourites.getState().items;
      const merged = await apiSend<Favourite[]>('POST', '/user/favorites/sync', {
        items: local.map(({ kind, id, name, imageUrl, addedAt }) => ({ kind, id, name, imageUrl, addedAt })),
      });
      useFavourites.getState().replaceAll(merged.data);

      const prefs = await apiGet<UserPreferences>('/user/preferences');
      const localTz = usePreferences.getState().timezone;
      if (prefs.data.timezone) usePreferences.setState({ timezone: prefs.data.timezone });
      else if (localTz) await apiSend('PUT', '/user/preferences', { timezone: localTz });

      const notif = await apiGet<NotificationPreferences>('/user/notifications');
      const anyRemote = Object.values(notif.data).some(Boolean);
      const localPrefs = useNotifications.getState().prefs;
      if (anyRemote) useNotifications.getState().replacePrefs(notif.data);
      else if (Object.values(localPrefs).some(Boolean)) await apiSend('PUT', '/user/notifications', localPrefs);

      useAuth.getState().set({ syncError: null });
    } catch (e) {
      useAuth.getState().set({ syncError: (e as Error).message });
    } finally {
      // Only now start writing through, so the merge isn't double-sent.
      setFavouritesRemote(saveFavourite);
      setPreferencesRemote(async (tz) => void (await apiSend('PUT', '/user/preferences', { timezone: tz })));
      setNotificationsRemote(async (p) => void (await apiSend('PUT', '/user/notifications', p)));
      syncing = null;
    }
  })();
  return syncing;
}

function clearAccountData(): void {
  setFavouritesRemote(null);
  setPreferencesRemote(null);
  setNotificationsRemote(null);
  useFavourites.getState().replaceAll([]);
  usePreferences.setState({ timezone: null });
  useNotifications.setState({ prefs: DEFAULT_NOTIFICATION_PREFS, history: [] });
}

/** Wire Supabase auth events to the app. Call once at startup. */
export async function initAuth(): Promise<void> {
  if (!authConfigured) {
    useAuth.getState().set({ status: 'guest' });
    return;
  }
  // Separate chunk: the Supabase library isn't needed to render the first page.
  const { supabase } = await import('@/lib/supabase');
  if (!supabase) {
    useAuth.getState().set({ status: 'guest' });
    return;
  }
  let previousUser: string | null = null;
  supabase.auth.onAuthStateChange((event, session) => {
    useAuth.getState().set({
      session,
      user: session?.user ?? null,
      status: session ? 'signed-in' : 'guest',
      ...(event === 'PASSWORD_RECOVERY' ? { recovery: true } : {}),
    });
    const uid = session?.user.id ?? null;
    if (uid && uid !== previousUser) {
      previousUser = uid;
      // Defer: Supabase recommends not awaiting other calls inside this callback.
      setTimeout(() => void syncOnSignIn(), 0);
    }
    if (event === 'SIGNED_OUT') {
      previousUser = null;
      clearAccountData();
    }
  });
}

export async function signOut(): Promise<void> {
  const { supabase } = await import('@/lib/supabase');
  await supabase?.auth.signOut();
}
