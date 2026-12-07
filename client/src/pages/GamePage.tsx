import { decodeId, type GameDetail } from '@courtside/shared';
import { Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ButtonLink } from '@/components/common/Button';
import { EntityLogo } from '@/components/common/EntityLogo';
import { Section } from '@/components/common/Section';
import { Skeleton } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { TabPanel, Tabs, type TabItem } from '@/components/common/Tabs';
import { BoxScoreTable } from '@/components/games/BoxScoreTable';
import { HighlightsList } from '@/components/games/HighlightsList';
import { MatchHeader } from '@/components/games/MatchHeader';
import { PeriodScoreTable } from '@/components/games/PeriodScoreTable';
import { PlayByPlayList } from '@/components/games/PlayByPlayList';
import { TeamStatsComparison } from '@/components/games/TeamStatsComparison';
import { useGameDetail } from '@/hooks/useGameDetail';
import { useLeagues } from '@/hooks/useLeagues';
import { ApiError } from '@/services/api';
import { useTimezone } from '@/stores/preferencesStore';
import { teamLeaders } from '@/utils/boxscore';
import { formatLongDate, formatTime } from '@/utils/format';

type TabId = 'overview' | 'box' | 'team' | 'pbp' | 'info';

const STATUS_TEXT: Record<string, string> = {
  scheduled: 'Scheduled',
  live: 'In progress',
  halftime: 'Halftime',
  quarter_break: 'Break between periods',
  overtime: 'Overtime',
  finished: 'Final',
  postponed: 'Postponed',
  cancelled: 'Cancelled',
  unavailable: 'Status unavailable',
};

const PROVIDER_LABEL: Record<string, string> = {
  espn: 'ESPN',
  euroleague: 'EuroLeague',
  sportscore: 'SportScore',
  balldontlie: 'BALLDONTLIE',
  thesportsdb: 'TheSportsDB',
  rss: 'RSS',
};

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 border-l-2 border-court-sky bg-court-sky/5 px-3 py-2 text-sm text-court-muted">
      <Info className="mt-0.5 size-4 shrink-0 text-court-sky" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function Leaders({ detail }: { detail: GameDetail }) {
  if (!detail.boxScore.available) return null;
  const sides = [detail.boxScore.data.home, detail.boxScore.data.away];
  const all = sides.map((s) => ({ team: s.team, leaders: teamLeaders(s.players) }));
  if (all.every((x) => x.leaders.length === 0)) return null;
  return (
    <Section title="Game leaders">
      <div className="grid gap-3 sm:grid-cols-2">
        {all.map(({ team, leaders }) => (
          <div key={team.id} className="border border-court-border bg-court-bg-2">
            <div className="flex items-center gap-2 border-b border-court-border px-3 py-2 text-xs font-bold">
              <EntityLogo src={team.logoUrl} name={team.name} size="xs" /> {team.name}
            </div>
            <ul>
              {leaders.map((l) => (
                <li key={l.stat} className="flex items-center gap-3 border-t border-court-border px-3 py-2 first:border-t-0">
                  <EntityLogo src={l.line.player.headshotUrl} name={l.line.player.name} size="md" shape="circle" />
                  <Link to={`/players/${encodeURIComponent(l.line.player.id)}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-court-amber-soft">
                    {l.line.player.name}
                  </Link>
                  <span className="text-right">
                    <span className="display block text-xl font-bold leading-none tabular">{l.value}</span>
                    <span className="eyebrow">{l.label}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

function InfoList({ detail }: { detail: GameDetail }) {
  const tz = useTimezone();
  const g = detail.game;
  const rows: Array<[string, React.ReactNode]> = [
    ['Competition', g.competition.id === 'other' ? g.competition.name : <Link to={`/leagues/${g.competition.id}`} className="text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">{g.competition.name}</Link>],
    ['Date', formatLongDate(new Date(g.startTime), tz)],
    ['Tip-off', g.startTimeConfirmed ? `${formatTime(g.startTime, tz)} (${tz})` : 'Time to be confirmed'],
    ['Status', [STATUS_TEXT[g.status], g.statusDetail].filter(Boolean).join(' · ')],
    ['Venue', detail.info.venue ? [detail.info.venue.name, detail.info.venue.city].filter(Boolean).join(', ') : 'Not provided'],
    ['Attendance', detail.info.attendance ? detail.info.attendance.toLocaleString() : 'Not provided'],
    ['Officials', detail.info.officials?.length ? detail.info.officials.join(', ') : 'Not provided'],
    ['Season', g.season ?? 'Not provided'],
    ['Data source', PROVIDER_LABEL[g.provider] ?? g.provider],
  ];
  return (
    <dl className="grid grid-cols-[7rem_1fr] border border-court-border bg-court-bg-2 text-sm sm:grid-cols-[10rem_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="border-t border-court-border px-3 py-2.5 text-court-muted first-of-type:border-t-0">{k}</dt>
          <dd className="border-t border-court-border px-3 py-2.5 first-of-type:border-t-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function GamePage() {
  const { id = '' } = useParams();
  const valid = decodeId(id) !== null;
  const q = useGameDetail(valid ? id : undefined);
  const leagues = useLeagues();
  const [tab, setTab] = useState<TabId>('overview');

  const competition = useMemo(() => {
    const cid = q.data?.data.game.competition.id;
    return leagues.data?.data.find((c) => c.id === cid);
  }, [leagues.data, q.data]);
  const format = competition?.periodFormat ?? 'quarters';

  if (!valid) {
    return <EmptyState title="Not found" description="This link doesn't point to a valid game." action={<ButtonLink to="/scores" size="sm">Browse scores</ButtonLink>} />;
  }
  if (q.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading game">
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (q.isError) {
    const notFound = q.error instanceof ApiError && q.error.status === 404;
    return notFound ? (
      <EmptyState title="Game not found" description={q.error.message} action={<ButtonLink to="/scores" size="sm">Browse scores</ButtonLink>} />
    ) : (
      <ErrorState title="This game could not be loaded" description={q.error.message} onRetry={() => q.refetch()} />
    );
  }

  const d = q.data.data;
  // Some providers omit the league logo in match payloads; fill from the registry.
  const g = d.game.competition.logoUrl || !competition?.logoUrl ? d.game : { ...d.game, competition: { ...d.game.competition, logoUrl: competition.logoUrl } };
  const tabs: TabItem<TabId>[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'box', label: 'Box score', disabled: !d.boxScore.available, hint: d.boxScore.available ? undefined : d.boxScore.reason },
    { id: 'team', label: 'Team stats', disabled: !d.boxScore.available, hint: d.boxScore.available ? undefined : d.boxScore.reason },
    { id: 'pbp', label: 'Play-by-play', disabled: !d.playByPlay.available, hint: d.playByPlay.available ? undefined : d.playByPlay.reason },
    { id: 'info', label: 'Game info' },
  ];

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-court-muted">
        <Link to="/scores" className="hover:text-court-text hover:underline">Scores</Link>
        <span className="mx-1.5 text-court-faint">/</span>
        <span className="text-court-text">{g.home.abbreviation ?? g.home.name} vs {g.away.abbreviation ?? g.away.name}</span>
      </nav>

      <MatchHeader game={g} meta={q.data.meta} />

      <Tabs id="game-tabs" label="Match centre sections" items={tabs} value={tab} onChange={setTab} />

      <TabPanel tabsId="game-tabs" id={tab}>
        {tab === 'overview' && (
          <div className="space-y-8">
            <Section title={format === 'halves' ? 'Score by half' : 'Score by quarter'}>
              {g.home.periodScores && g.away.periodScores ? (
                <PeriodScoreTable game={g} format={format} />
              ) : (
                <Notice>
                  {g.status === 'scheduled'
                    ? 'Period scores appear once the game starts.'
                    : `${PROVIDER_LABEL[g.provider] ?? g.provider} does not supply period-by-period scores for this game.`}
                </Notice>
              )}
            </Section>
            <Leaders detail={d} />
            {d.highlights?.available && (
              <Section title="Highlights">
                <HighlightsList items={d.highlights.data} />
                <p className="mt-2 text-2xs text-court-faint">Official clips open on the publisher's site.</p>
              </Section>
            )}
            {!d.boxScore.available && <Notice>{d.boxScore.reason}</Notice>}
          </div>
        )}
        {tab === 'box' && d.boxScore.available && <BoxScoreTable box={d.boxScore.data} />}
        {tab === 'team' && d.boxScore.available && <TeamStatsComparison box={d.boxScore.data} />}
        {tab === 'pbp' && d.playByPlay.available && <PlayByPlayList events={d.playByPlay.data} game={g} format={format} />}
        {tab === 'info' && <InfoList detail={d} />}
      </TabPanel>
    </div>
  );
}
