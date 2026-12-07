import type { RosterEntry } from '@courtside/shared';
import { Link } from 'react-router';
import { DataTable, type Column } from '@/components/common/DataTable';
import { EntityLogo } from '@/components/common/EntityLogo';
import { FollowButton } from '@/components/common/FollowButton';

const heightValue = (h: string | null) => {
  if (!h) return null;
  const cm = /(\d+)\s*cm/.exec(h);
  if (cm) return Number(cm[1]);
  const ft = /(\d+)'\s*(\d+)?/.exec(h);
  return ft ? Number(ft[1]) * 30.48 + Number(ft[2] ?? 0) * 2.54 : null;
};

export function RosterTable({ roster }: { roster: RosterEntry[] }) {
  const hasBackground = roster.some((r) => r.background);
  const hasNationality = roster.some((r) => r.nationality);
  const cols: Column<RosterEntry>[] = [
    { key: 'jersey', header: '#', title: 'Jersey', align: 'center', cell: (r) => <span className="text-court-muted">{r.jersey ?? '—'}</span>, sortValue: (r) => (r.jersey ? Number(r.jersey) : null), className: 'w-10' },
    {
      key: 'player',
      header: 'Player',
      sticky: true,
      className: 'min-w-[12rem]',
      cell: (r) => (
        <span className="flex items-center gap-2">
          <Link to={`/players/${encodeURIComponent(r.player.id)}`} className="flex min-w-0 items-center gap-2 hover:text-court-amber-soft">
            <EntityLogo src={r.player.headshotUrl} name={r.player.name} size="md" shape="circle" />
            <span className="truncate font-semibold">{r.player.name}</span>
          </Link>
          <FollowButton kind="player" id={r.player.id} name={r.player.name} imageUrl={r.player.headshotUrl} className="ml-auto size-7" />
        </span>
      ),
      sortValue: (r) => r.player.name,
    },
    { key: 'pos', header: 'Pos', title: 'Position', cell: (r) => r.position ?? '—', sortValue: (r) => r.position },
    { key: 'ht', header: 'Ht', title: 'Height', align: 'right', cell: (r) => r.height ?? '—', sortValue: (r) => heightValue(r.height) },
    { key: 'wt', header: 'Wt', title: 'Weight', align: 'right', cell: (r) => r.weight ?? '—', sortValue: (r) => (r.weight ? parseFloat(r.weight) : null) },
    { key: 'age', header: 'Age', title: 'Age', align: 'right', cell: (r) => r.age ?? '—', sortValue: (r) => r.age },
    ...(hasNationality ? [{ key: 'nat', header: 'Nationality', cell: (r: RosterEntry) => r.nationality ?? '—', sortValue: (r: RosterEntry) => r.nationality }] : []),
    ...(hasBackground ? [{ key: 'bg', header: 'College', cell: (r: RosterEntry) => r.background ?? '—', sortValue: (r: RosterEntry) => r.background }] : []),
  ];
  return <DataTable caption="Roster" columns={cols} rows={roster} rowKey={(r) => r.player.id} minWidth={640} />;
}
