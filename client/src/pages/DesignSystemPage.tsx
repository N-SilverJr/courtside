import type { Game, GameTeam } from '@courtside/shared';
import { Bell, Plus } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button, IconButton } from '@/components/common/Button';
import { DataTable, type Column } from '@/components/common/DataTable';
import { Freshness } from '@/components/common/Freshness';
import { Field, SearchInput, Select, Switch, TextInput } from '@/components/common/Inputs';
import { Modal } from '@/components/common/Modal';
import { PageHeader, Section } from '@/components/common/Section';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState, PendingFeature } from '@/components/common/States';
import { TabPanel, Tabs } from '@/components/common/Tabs';
import { GameCard } from '@/components/games/GameCard';
import { GameRow } from '@/components/games/GameRow';

/*
 * DEVELOPMENT-ONLY design system reference (/dev/design). Uses FICTIONAL
 * teams and numbers purely to review component visuals; never routed in
 * production builds.
 */

const team = (n: string, abbr: string, score: number | null, winner: boolean | null): GameTeam => ({
  id: `espn:sample:${abbr}`, name: n, shortName: n.split(' ').pop()!, abbreviation: abbr, logoUrl: null,
  score, periodScores: null, winner, record: null,
});
const fresh = () => ({ provider: 'espn' as const, fetchedAt: new Date().toISOString(), stale: false });
const base = { provider: 'espn' as const, competition: { id: 'sample', name: 'Sample League', shortName: 'SAMPLE', logoUrl: null }, season: null, startTimeConfirmed: true, statusDetail: null, venue: null, detail: { boxScore: false, playByPlay: false, teamStats: false } };

const SAMPLE_GAMES: Game[] = [
  { ...base, id: 'espn:sample:1', startTime: new Date().toISOString(), status: 'live', period: 3, periodLabel: 'Q3', clock: '4:32', home: team('Harbor City Gulls', 'HCG', 71, null), away: team('Mesa Ridge Coyotes', 'MRC', 68, null), source: fresh() },
  { ...base, id: 'espn:sample:2', startTime: new Date().toISOString(), status: 'halftime', period: 2, periodLabel: 'Q2', clock: null, home: team('Northfield Owls', 'NFO', 48, null), away: team('Lakeview Pilots', 'LVP', 52, null), source: fresh() },
  { ...base, id: 'espn:sample:3', startTime: new Date().toISOString(), status: 'live', period: 4, periodLabel: 'Q4', clock: '1:05', home: team('Stale Example A', 'SEA', 90, null), away: team('Stale Example B', 'SEB', 88, null), source: { provider: 'espn', fetchedAt: new Date(Date.now() - 6 * 60_000).toISOString(), stale: true } },
  { ...base, id: 'espn:sample:4', startTime: new Date(Date.now() + 3 * 3600_000).toISOString(), status: 'scheduled', period: null, periodLabel: null, clock: null, home: team('Granite Bay Rams', 'GBR', null, null), away: team('Cedar Falls Hawks', 'CFH', null, null), source: fresh() },
  { ...base, id: 'espn:sample:5', startTime: new Date(Date.now() - 5 * 3600_000).toISOString(), status: 'finished', period: 5, periodLabel: 'OT', clock: null, home: team('Iron Hill Miners', 'IHM', 112, true), away: team('Bayside Herons', 'BSH', 109, false), source: fresh() },
  { ...base, id: 'espn:sample:6', startTime: new Date().toISOString(), status: 'postponed', period: null, periodLabel: null, clock: null, home: team('Summit Peaks', 'SMP', null, null), away: team('Delta Rivers', 'DTR', null, null), source: fresh() },
];

interface SampleLine { name: string; min: number; pts: number; reb: number; ast: number; fg: string }
const SAMPLE_LINES: SampleLine[] = [
  { name: 'Sample Player A', min: 34, pts: 27, reb: 6, ast: 8, fg: '10-19' },
  { name: 'Sample Player B', min: 31, pts: 18, reb: 11, ast: 2, fg: '7-12' },
  { name: 'Sample Player C', min: 28, pts: 9, reb: 3, ast: 5, fg: '3-9' },
];
const COLS: Column<SampleLine>[] = [
  { key: 'name', header: 'Player', cell: (r) => <span className="font-semibold">{r.name}</span>, sticky: true },
  { key: 'min', header: 'MIN', title: 'Minutes', cell: (r) => r.min, sortValue: (r) => r.min, align: 'right' },
  { key: 'pts', header: 'PTS', title: 'Points', cell: (r) => <b>{r.pts}</b>, sortValue: (r) => r.pts, align: 'right' },
  { key: 'reb', header: 'REB', title: 'Rebounds', cell: (r) => r.reb, sortValue: (r) => r.reb, align: 'right' },
  { key: 'ast', header: 'AST', title: 'Assists', cell: (r) => r.ast, sortValue: (r) => r.ast, align: 'right' },
  { key: 'fg', header: 'FG', title: 'Field goals', cell: (r) => r.fg, align: 'right' },
];

const SWATCHES = ['court-bg', 'court-bg-2', 'court-card', 'court-raised', 'court-border', 'court-text', 'court-muted', 'court-faint', 'court-amber', 'court-sky', 'court-live', 'court-ok', 'court-warn'];

export default function DesignSystemPage() {
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  const [seg, setSeg] = useState('all');
  const [sw, setSw] = useState(true);
  const [modal, setModal] = useState(false);

  return (
    <div className="space-y-10">
      <PageHeader title="Design system" eyebrow="Development only" subtitle="Component reference. All teams, players and numbers on this page are fictional samples." />

      <Section title="Colour">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {SWATCHES.map((s) => (
            <div key={s} className="border border-court-border">
              <div className="h-10" style={{ background: `var(--color-${s})` }} />
              <div className="px-2 py-1 text-2xs text-court-muted">{s}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <div className="space-y-2">
          <p className="display text-[1.75rem] font-bold leading-tight">Display 28 · page titles</p>
          <p className="display text-base font-bold">Display 16 · section headers</p>
          <p className="text-sm">Body 14 · default UI text, compact and readable</p>
          <p className="text-xs text-court-muted">Caption 12 · metadata</p>
          <p className="eyebrow">Eyebrow 11 · table heads</p>
          <p className="display text-3xl font-bold tabular">112 – 109</p>
        </div>
      </Section>

      <Section title="Buttons & badges">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" icon={<Plus className="size-4" />}>Primary</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button size="sm">Small</Button>
          <Button disabled>Disabled</Button>
          <IconButton label="Icon button"><Bell className="size-4" /></IconButton>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>Neutral</Badge><Badge tone="amber">Amber</Badge><Badge tone="sky">Sky</Badge>
          <Badge tone="live">Live</Badge><Badge tone="ok">OK</Badge><Badge tone="warn">Warn</Badge>
        </div>
      </Section>

      <Section title="Games (sample data)">
        <div className="no-scrollbar -mx-4 mb-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {SAMPLE_GAMES.slice(0, 5).map((g) => <GameCard key={g.id} game={g} />)}
        </div>
        <div className="border border-court-border bg-court-bg-2">
          {SAMPLE_GAMES.map((g) => <GameRow key={g.id} game={g} />)}
        </div>
        <p className="mt-2 text-xs text-court-faint">Row 3 shows stale in-progress data: no live treatment, "Updates paused".</p>
      </Section>

      <Section title="Tabs & filters">
        <Tabs id="ds-tabs" label="Sample tabs" value={tab} onChange={setTab} items={[{ id: 'a', label: 'Overview' }, { id: 'b', label: 'Box score' }, { id: 'c', label: 'Play-by-play', disabled: true, hint: 'Unavailable' }]} />
        <TabPanel tabsId="ds-tabs" id={tab}><p className="text-sm text-court-muted">Panel “{tab}”. Use arrow keys on the tabs.</p></TabPanel>
        <SegmentedControl className="mt-4" label="Sample filter" value={seg} onChange={setSeg} options={[{ value: 'all', label: 'All', count: 12 }, { value: 'live', label: 'Live', count: 2 }, { value: 'fin', label: 'Finished' }]} />
      </Section>

      <Section title="Table (sortable)">
        <DataTable caption="Sample box score" columns={COLS} rows={SAMPLE_LINES} rowKey={(r) => r.name} initialSort={{ key: 'pts', dir: 'desc' }} />
      </Section>

      <Section title="Forms">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Text input" htmlFor="ds-t"><TextInput id="ds-t" placeholder="Placeholder" /></Field>
          <Field label="Select" htmlFor="ds-s"><Select id="ds-s"><option>Option one</option><option>Option two</option></Select></Field>
          <SearchInput placeholder="Search" aria-label="Sample search" />
          <Switch label="Switch" description="With a description" checked={sw} onChange={setSw} />
        </div>
      </Section>

      <Section title="States">
        <div className="grid gap-3 lg:grid-cols-2">
          <EmptyState compact title="Empty state" description="Nothing to show." />
          <ErrorState compact description="Error state with retry." onRetry={() => undefined} />
          <PendingFeature title="Pending feature" description="Explicitly not connected yet." />
          <div><SkeletonList rows={3} /><Freshness className="mt-2" fetchedAt={new Date(Date.now() - 120_000).toISOString()} /> <Freshness fetchedAt={new Date(Date.now() - 600_000).toISOString()} stale /></div>
        </div>
      </Section>

      <Section title="Modal">
        <Button onClick={() => setModal(true)}>Open modal</Button>
        <Modal open={modal} onClose={() => setModal(false)} title="Sample modal" footer={<Button size="sm" variant="primary" onClick={() => setModal(false)}>Done</Button>}>
          Native dialog: Esc closes, focus is trapped, backdrop click closes.
        </Modal>
      </Section>
    </div>
  );
}
