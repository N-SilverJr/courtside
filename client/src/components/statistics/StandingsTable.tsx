import type { Standings, StandingsRow } from '@courtside/shared';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/common/Badge';
import { DataTable, type Column } from '@/components/common/DataTable';
import { EntityLogo } from '@/components/common/EntityLogo';
import { Field, Select } from '@/components/common/Inputs';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { cn } from '@/utils/cn';
import { formatStat } from '@/utils/format';

const PROVIDER: Record<string, string> = { espn: 'ESPN', euroleague: 'EuroLeague' };

const pctText = (v: number | null) => (v === null ? '—' : v.toFixed(3).replace(/^0/, ''));
const signed = (v: number | null) => (v === null ? '—' : v > 0 ? `+${v}` : String(v));
const gbText = (v: number | null) => (v === null ? '—' : v === 0 ? '–' : String(v));

type ColKey = keyof Pick<StandingsRow, 'gamesPlayed' | 'wins' | 'losses' | 'winPct' | 'gamesBehind' | 'pointsFor' | 'pointsAgainst' | 'pointDifferential' | 'streak'>;

const STAT_COLUMNS: Array<{ key: ColKey; header: string; title: string; render: (r: StandingsRow) => string; compact?: boolean }> = [
  { key: 'gamesPlayed', header: 'GP', title: 'Games played', render: (r) => formatStat(r.gamesPlayed) },
  { key: 'wins', header: 'W', title: 'Wins', render: (r) => formatStat(r.wins), compact: true },
  { key: 'losses', header: 'L', title: 'Losses', render: (r) => formatStat(r.losses), compact: true },
  { key: 'winPct', header: 'PCT', title: 'Win percentage', render: (r) => pctText(r.winPct), compact: true },
  { key: 'gamesBehind', header: 'GB', title: 'Games behind', render: (r) => gbText(r.gamesBehind), compact: true },
  { key: 'pointsFor', header: 'PF', title: 'Points scored', render: (r) => formatStat(r.pointsFor) },
  { key: 'pointsAgainst', header: 'PA', title: 'Points conceded', render: (r) => formatStat(r.pointsAgainst) },
  { key: 'pointDifferential', header: 'DIFF', title: 'Point differential', render: (r) => signed(r.pointDifferential) },
  { key: 'streak', header: 'STRK', title: 'Current streak', render: (r) => r.streak ?? '—' },
];

/**
 * Standings with competition-appropriate columns: a column is shown only if
 * the provider supplied it for at least one team (e.g. no GB for EuroLeague).
 */
export function StandingsTable({
  standings,
  compact = false,
  limit,
  highlight = [],
  initialGroup,
}: {
  standings: Standings;
  compact?: boolean;
  limit?: number;
  highlight?: string[];
  initialGroup?: string;
}) {
  const [groupId, setGroupId] = useState(initialGroup ?? standings.groups[0]?.id);
  const group = standings.groups.find((g) => g.id === groupId) ?? standings.groups[0];

  const columns = useMemo(() => {
    const rows = standings.groups.flatMap((g) => g.rows);
    const has = (k: ColKey) => rows.some((r) => r[k] !== null);
    const extras = compact ? [] : [...new Set(rows.flatMap((r) => Object.keys(r.extra)))];
    const cols: Column<StandingsRow>[] = [
      { key: 'position', header: '#', title: 'Position', align: 'center', cell: (r) => <span className="text-court-muted">{r.position}</span>, sortValue: (r) => r.position, className: 'w-8' },
      {
        key: 'team',
        header: 'Team',
        sticky: true,
        className: compact ? 'max-w-[9rem]' : 'min-w-[11rem]',
        cell: (r) => (
          <Link to={`/teams/${encodeURIComponent(r.team.id)}`} className="flex items-center gap-2 hover:text-court-amber-soft">
            <EntityLogo src={r.team.logoUrl} name={r.team.name} size="xs" />
            <span className="truncate font-semibold">{compact ? (r.team.shortName ?? r.team.name) : r.team.name}</span>
          </Link>
        ),
        sortValue: (r) => r.team.name,
      },
      ...STAT_COLUMNS.filter((c) => has(c.key) && (!compact || c.compact)).map(
        (c): Column<StandingsRow> => ({
          key: c.key,
          header: c.header,
          title: c.title,
          align: 'right',
          cell: (r) => (c.key === 'winPct' ? <span className="font-semibold">{c.render(r)}</span> : c.render(r)),
          sortValue: (r) => r[c.key] as number | string | null,
        }),
      ),
      ...extras.map((k): Column<StandingsRow> => ({ key: `x-${k}`, header: k.toUpperCase(), title: k, align: 'right', cell: (r) => r.extra[k] ?? '—' })),
    ];
    return cols;
  }, [standings, compact]);

  const rows = limit ? group.rows.slice(0, limit) : group.rows;
  const many = standings.groups.length > 4;

  return (
    <div>
      {!compact && (
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          {standings.groups.length > 1 &&
            (many ? (
              <div className="w-full max-w-xs">
                <Field label="Group" htmlFor="standings-group">
                  <Select id="standings-group" value={group.id} onChange={(e) => setGroupId(e.target.value)}>
                    {standings.groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            ) : (
              <SegmentedControl label="Standings group" value={group.id} onChange={setGroupId} options={standings.groups.map((g) => ({ value: g.id, label: g.name }))} />
            ))}
          <div className="flex items-center gap-2 text-xs text-court-muted">
            <Badge tone={standings.kind === 'official' ? 'ok' : 'warn'}>{standings.kind === 'official' ? 'Official' : 'Calculated'}</Badge>
            {standings.kind === 'official' ? `Published by ${PROVIDER[standings.source.provider] ?? standings.source.provider}` : 'Calculated by CourtSide from final results'}
            {standings.season && ` · ${standings.season}`}
          </div>
        </div>
      )}
      {compact && many && (
        <Select aria-label="Standings group" value={group.id} onChange={(e) => setGroupId(e.target.value)} className="mb-2 h-8 text-xs">
          {standings.groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </Select>
      )}
      {compact && !many && standings.groups.length > 1 && (
        <SegmentedControl
          label="Standings group"
          value={group.id}
          onChange={setGroupId}
          className="mb-2"
          options={standings.groups.map((g) => ({ value: g.id, label: g.name.replace(/ Conference$/, '') }))}
        />
      )}
      <DataTable
        key={group.id}
        caption={`${standings.competition.name} standings: ${group.name}`}
        columns={columns}
        rows={rows}
        rowKey={(r) => r.team.id}
        rowClassName={(r) => cn(highlight.includes(r.team.id) && 'bg-court-amber/[0.07]')}
        minWidth={compact ? 0 : 640}
      />
      {!compact && <p className="mt-2 text-2xs text-court-faint">Select a column heading to sort. Columns the provider doesn't publish for this competition are hidden.</p>}
    </div>
  );
}
