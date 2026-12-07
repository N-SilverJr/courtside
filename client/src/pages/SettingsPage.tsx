import type { NotificationType } from '@courtside/shared';
import { BellOff, BellRing, ChevronRight, CircleCheck, TriangleAlert, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, ButtonLink } from '@/components/common/Button';
import { Field, Select, Switch } from '@/components/common/Inputs';
import { Modal } from '@/components/common/Modal';
import { PageHeader, Section } from '@/components/common/Section';
import { InstallCard } from '@/components/pwa/InstallCard';
import { authConfigured } from '@/lib/authConfig';
import { signOut } from '@/services/account';
import { useAuth } from '@/stores/authStore';
import { useFavourites } from '@/stores/favouritesStore';
import { DEFAULT_NOTIFICATION_PREFS, useNotifications } from '@/stores/notificationStore';
import { usePreferences } from '@/stores/preferencesStore';
import { useRecentSearches } from '@/stores/recentSearchStore';
import { deviceTimezone, formatTime } from '@/utils/format';

const NOTIFICATION_TYPES: Array<[NotificationType, string, string]> = [
  ['game_starting_soon', 'Game starting soon', '15 minutes before tip-off'],
  ['game_started', 'Game started', 'When a game tips off'],
  ['halftime', 'Halftime', 'Score at the break'],
  ['favorite_team_result', 'Team result', 'Win or loss with the final score (replaces “Final score” for your teams)'],
  ['final_score', 'Final score', 'Final score of games your teams play'],
];

function allTimezones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['UTC'];
  }
}

type Permission = NotificationPermission | 'unsupported';
const currentPermission = (): Permission => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

export default function SettingsPage() {
  const [params] = useSearchParams();
  const auth = useAuth();
  const timezone = usePreferences((s) => s.timezone);
  const setTimezone = usePreferences((s) => s.setTimezone);
  const favItems = useFavourites((s) => s.items);
  const favError = useFavourites((s) => s.syncError);
  const prefs = useNotifications((s) => s.prefs);
  const setPref = useNotifications((s) => s.setPref);
  const [permission, setPermission] = useState<Permission>(currentPermission);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const zones = useMemo(allTimezones, []);
  const device = deviceTimezone();
  const effective = timezone ?? device;
  const followedTeams = favItems.filter((i) => i.kind === 'team').length;
  const signedIn = auth.status === 'signed-in';

  function clearLocalData() {
    useFavourites.getState().replaceAll([]);
    usePreferences.setState({ timezone: null });
    useRecentSearches.setState({ terms: [] });
    useNotifications.setState({ prefs: DEFAULT_NOTIFICATION_PREFS, history: [] });
    setConfirmOpen(false);
    setCleared(true);
  }

  async function askPermission() {
    if (typeof Notification === 'undefined') return;
    setPermission(await Notification.requestPermission());
  }

  return (
    <div className="max-w-2xl space-y-10">
      <PageHeader title="Settings" />

      {params.get('password') === 'updated' && (
        <p role="status" className="flex items-center gap-2 border-l-2 border-court-ok bg-court-ok/5 px-3 py-2 text-sm">
          <CircleCheck className="size-4 text-court-ok" aria-hidden /> Your password has been updated.
        </p>
      )}

      <Section title="Account">
        <div className="flex flex-wrap items-center gap-3 border border-court-border bg-court-bg-2 p-3">
          <span className="inline-flex size-10 items-center justify-center rounded-full border border-court-border text-sm font-bold uppercase text-court-muted">
            {signedIn ? (auth.user?.email?.[0] ?? '?') : <UserRound className="size-5" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            {signedIn ? (
              <>
                <p className="truncate text-sm font-semibold">{auth.user?.email}</p>
                <p className="text-xs text-court-muted">Favourites, timezone and alert settings sync to your account.</p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">Guest</p>
                <p className="text-xs text-court-muted">
                  {authConfigured ? 'Saved on this device only. Create an account to keep your favourites on every device.' : 'Saved on this device only.'}
                </p>
              </>
            )}
          </div>
          {signedIn ? (
            <div className="flex gap-2">
              <ButtonLink to="/update-password" size="sm" variant="ghost">Change password</ButtonLink>
              <Button size="sm" onClick={() => void signOut()}>Sign out</Button>
            </div>
          ) : (
            authConfigured && (
              <div className="flex gap-2">
                <ButtonLink to="/login?next=/settings" size="sm">Sign in</ButtonLink>
                <ButtonLink to="/signup" size="sm" variant="primary">Create account</ButtonLink>
              </div>
            )
          )}
        </div>
        {signedIn && (auth.syncError || favError) && (
          <p role="alert" className="mt-2 flex items-start gap-2 text-xs text-court-warn">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {auth.syncError ?? favError} Changes are kept on this device until syncing works again.
          </p>
        )}
      </Section>

      <Section title="Preferences" id="timezone">
        <Field label="Timezone" htmlFor="tz" hint={`All game times are shown in this timezone. Now: ${formatTime(new Date().toISOString(), effective)} in ${effective}.`}>
          <Select id="tz" value={timezone ?? ''} onChange={(e) => setTimezone(e.target.value || null)}>
            <option value="">Use device timezone ({device})</option>
            {zones.map((z) => (
              <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Notifications" id="notifications">
        <div className="mb-3 space-y-2 text-sm text-court-muted">
          <p>
            Alerts are for games involving the <Link to="/favourites" className="text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">teams you follow</Link> ({followedTeams}).
            They're delivered while CourtSide is open in a browser tab. The free hosting has no push server, so nothing arrives when the app is closed.
          </p>
          {permission === 'granted' && <p className="flex items-center gap-2 text-court-ok"><BellRing className="size-4" aria-hidden /> Browser notifications are allowed.</p>}
          {permission === 'default' && (
            <div className="flex flex-wrap items-center gap-3">
              <span>Allow browser notifications to see alerts outside this tab. Otherwise they appear under the bell.</span>
              <Button size="sm" onClick={askPermission}>Allow notifications</Button>
            </div>
          )}
          {permission === 'denied' && <p className="flex items-center gap-2 text-court-warn"><BellOff className="size-4" aria-hidden /> Notifications are blocked for this site in your browser settings. Alerts still appear under the bell.</p>}
          {permission === 'unsupported' && <p>This browser doesn't support notifications. Alerts appear under the bell.</p>}
        </div>
        <div className="divide-y divide-court-border border-y border-court-border">
          {NOTIFICATION_TYPES.map(([id, label, description]) => (
            <Switch key={id} label={label} description={description} checked={prefs[id]} onChange={(v) => setPref(id, v)} />
          ))}
          <Switch
            label="Favourite player performance"
            description="Not available: the free data sources don't update player stats reliably during games."
            checked={false}
            onChange={() => undefined}
            disabled
          />
        </div>
        {followedTeams === 0 && Object.values(prefs).some(Boolean) && (
          <p className="mt-2 text-xs text-court-warn">You don't follow any teams yet, so no alerts will be sent.</p>
        )}
      </Section>

      <Section title="Install app" id="install">
        <InstallCard />
      </Section>

      <Section title="Data & privacy">
        <Link to="/settings/sources" className="flex items-center justify-between border border-court-border bg-court-bg-2 px-3 py-3 text-sm font-semibold transition-colors hover:bg-court-card">
          Data sources and coverage
          <ChevronRight className="size-4 text-court-faint" aria-hidden />
        </Link>
        {signedIn ? (
          <p className="mt-4 text-sm text-court-muted">Signing out removes your account's favourites and settings from this device. They stay saved in your account.</p>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-court-muted">
              {cleared ? 'Local data cleared.' : `Remove your ${favItems.length} favourite${favItems.length === 1 ? '' : 's'}, preferences, alerts and recent searches from this device.`}
            </p>
            <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)}>Clear local data</Button>
          </div>
        )}
      </Section>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Clear local data?"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button size="sm" variant="danger" onClick={clearLocalData}>Clear data</Button>
          </>
        }
      >
        This removes your favourites, timezone choice, alert settings and recent searches from this browser. It can't be undone.
      </Modal>
    </div>
  );
}
