import type { BoxScore, PlayerGameLine } from '@courtside/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable, type Column } from '@/components/common/DataTable';
import { EntityLogo } from '@/components/common/EntityLogo';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { minutesValue, pct, splitText } from '@/utils/boxscore';
import { formatStat } from '@/utils/format';

const num = (k: keyof PlayerGameLine, header: string, title: string): Column<PlayerGameLine> => ({
  key: k,
  header,
  title,
  align: 'right',
  cell: (r) => formatStat(r[k] as number | null),
  sortValue: (r) => r[k] as number | null,
});

const shooting = (k: 'fieldGoals' | 'threePointers' | 'freeThrows', header: string, title: string): Column<PlayerGameLine> => ({
  key: k,
  header,
  title,
  align: 'right',
  cell: (r) => splitText(r[k]),
  sortValue: (r) => pct(r[k]),
});

const COLUMNS: Column<PlayerGameLine>[] = [
  {
    key: 'player',
    header: 'Player',
    sticky: true,
    className: 'min-w-[10rem] max-w-[13rem]',
    cell: (r) => (
      <Link to={`/players/${encodeURIComponent(r.player.id)}`} className="flex items-center gap-2 hover:text-court-amber-soft">
        <EntityLogo src={r.player.headshotUrl} name={r.player.name} size="sm" shape="circle" />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{r.player.name}</span>
          <span className="block text-2xs text-court-faint">
            {[r.jersey && `#${r.jersey}`, r.position, r.starter && 'Starter'].filter(Boolean).join(' · ')}
          </span>
        </span>
      </Link>
    ),
    sortValue: (r) => r.player.name,
  },
  { key: 'minutes', header: 'MIN', title: 'Minutes', align: 'right', cell: (r) => r.minutes ?? '—', sortValue: (r) => minutesValue(r.minutes) },
  { ...num('points', 'PTS', 'Points'), cell: (r) => <span className="font-bold">{formatStat(r.points)}</span> },
  num('rebounds', 'REB', 'Rebounds'),
  num('assists', 'AST', 'Assists'),
  num('steals', 'STL', 'Steals'),
  num('blocks', 'BLK', 'Blocks'),
  num('turnovers', 'TO', 'Turnovers'),
  shooting('fieldGoals', 'FG', 'Field goals made-attempted'),
  shooting('threePointers', '3PT', 'Three-pointers made-attempted'),
  shooting('freeThrows', 'FT', 'Free throws made-attempted'),
  num('offensiveRebounds', 'OREB', 'Offensive rebounds'),
  num('defensiveRebounds', 'DREB', 'Defensive rebounds'),
  num('fouls', 'PF', 'Personal fouls'),
  { ...num('plusMinus', '+/-', 'Plus/minus'), cell: (r) => (r.plusMinus === null ? '—' : r.plusMinus > 0 ? `+${r.plusMinus}` : String(r.plusMinus)) },
];

/** Sortable box score with a home/away switch, totals row and DNP list. */
export function BoxScoreTable({ box }: { box: BoxScore }) {
  const [side, setSide] = useState<'home' | 'away'>('home');
  const team = box[side];
  const played = team.players.filter((p) => !p.didNotPlay);
  const dnp = team.players.filter((p) => p.didNotPlay);
  const t = team.totals;
  const sum = (k: keyof PlayerGameLine) => {
    const vals = played.map((p) => p[k]).filter((v): v is number => typeof v === 'number');
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  };

  const footer = {
    player: 'Totals',
    points: formatStat(sum('points')),
    rebounds: formatStat(t?.rebounds ?? sum('rebounds')),
    assists: formatStat(t?.assists ?? sum('assists')),
    steals: formatStat(t?.steals ?? sum('steals')),
    blocks: formatStat(t?.blocks ?? sum('blocks')),
    turnovers: formatStat(t?.turnovers ?? sum('turnovers')),
    fieldGoals: splitText(t?.fieldGoals),
    threePointers: splitText(t?.threePointers),
    freeThrows: splitText(t?.freeThrows),
    offensiveRebounds: formatStat(t?.offensiveRebounds ?? sum('offensiveRebounds')),
    defensiveRebounds: formatStat(t?.defensiveRebounds ?? sum('defensiveRebounds')),
    fouls: formatStat(t?.fouls ?? sum('fouls')),
  };

  return (
    <div>
      <SegmentedControl<'home' | 'away'>
        label="Choose team"
        value={side}
        onChange={setSide}
        className="mb-3"
        options={[
          { value: 'home', label: box.home.team.shortName ?? box.home.team.name },
          { value: 'away', label: box.away.team.shortName ?? box.away.team.name },
        ]}
      />
      <DataTable
        key={side}
        caption={`${team.team.name} box score`}
        columns={COLUMNS}
        rows={played}
        rowKey={(r) => r.player.id}
        footer={footer}
        minWidth={900}
      />
      {dnp.length > 0 && (
        <p className="mt-3 text-xs text-court-muted">
          <span className="font-semibold text-court-text">Did not play: </span>
          {dnp.map((p) => `${p.player.name}${p.dnpReason ? ` (${p.dnpReason.toLowerCase()})` : ''}`).join(', ')}
        </p>
      )}
      <p className="mt-2 text-2xs text-court-faint">Select a column heading to sort. Dashes mean the provider did not supply the value.</p>
    </div>
  );
}
