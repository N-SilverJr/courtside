import { Star, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink, IconButton } from '@/components/common/Button';
import { EntityLogo } from '@/components/common/EntityLogo';
import { PageHeader, Section } from '@/components/common/Section';
import { EmptyState, PendingFeature } from '@/components/common/States';
import { TabPanel, Tabs } from '@/components/common/Tabs';
import { authConfigured } from '@/lib/authConfig';
import { useAuth } from '@/stores/authStore';
import { useFavourites, type FavouriteItem, type FavouriteKind } from '@/stores/favouritesStore';

type TabId = 'all' | FavouriteKind;

const hrefFor = (i: FavouriteItem) =>
  i.kind === 'league' ? `/leagues/${i.id}` : i.kind === 'team' ? `/teams/${encodeURIComponent(i.id)}` : `/players/${encodeURIComponent(i.id)}`;

const KIND_LABEL: Record<FavouriteKind, string> = { team: 'Team', player: 'Player', league: 'League' };

export default function FavouritesPage() {
  const items = useFavourites((s) => s.items);
  const remove = useFavourites((s) => s.remove);
  const [tab, setTab] = useState<TabId>('all');
  const signedIn = useAuth((s) => s.status === 'signed-in');

  const counts = useMemo(
    () => ({
      team: items.filter((i) => i.kind === 'team').length,
      player: items.filter((i) => i.kind === 'player').length,
      league: items.filter((i) => i.kind === 'league').length,
    }),
    [items],
  );
  const shown = tab === 'all' ? items : items.filter((i) => i.kind === tab);

  return (
    <div>
      <PageHeader
        title="Favourites"
        subtitle={
          signedIn ? (
            'Synced to your account.'
          ) : authConfigured ? (
            <>Saved on this device. <Link to="/signup" className="text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Create an account</Link> to sync across devices.</>
          ) : (
            'Saved on this device.'
          )
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={Star}
          title="You're not following anything yet"
          description="Star leagues, teams and players to collect their games and news here."
          action={<ButtonLink to="/leagues" size="sm" variant="primary">Browse leagues</ButtonLink>}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <Tabs
              id="fav-tabs"
              label="Favourite types"
              value={tab}
              onChange={setTab}
              items={[
                { id: 'all', label: `All ${items.length}` },
                { id: 'league', label: `Leagues ${counts.league}` },
                { id: 'team', label: `Teams ${counts.team}` },
                { id: 'player', label: `Players ${counts.player}` },
              ]}
            />
            <TabPanel tabsId="fav-tabs" id={tab}>
              {shown.length === 0 ? (
                <EmptyState compact title="Nothing here yet" description="Follow some from their pages." />
              ) : (
                <ul className="border border-court-border bg-court-bg-2">
                  {shown.map((i) => (
                    <li key={`${i.kind}:${i.id}`} className="flex items-center gap-3 border-t border-court-border px-3 py-2 first:border-t-0 hover:bg-court-card">
                      <Link to={hrefFor(i)} className="flex min-w-0 flex-1 items-center gap-3">
                        <EntityLogo src={i.imageUrl} name={i.name} size="md" shape={i.kind === 'player' ? 'circle' : 'square'} />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{i.name}</span>
                          <span className="text-xs text-court-muted">{KIND_LABEL[i.kind]}</span>
                        </span>
                      </Link>
                      <IconButton label={`Unfollow ${i.name}`} onClick={() => remove(i.kind, i.id)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              )}
            </TabPanel>
          </div>
          <div className="space-y-8">
            <Section title="Upcoming games">
              <PendingFeature title="Not connected yet" description="Upcoming games for the teams you follow will appear here." />
            </Section>
            <Section title="Recent results">
              <PendingFeature title="Not connected yet" description="Your teams' latest results will appear here." />
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
