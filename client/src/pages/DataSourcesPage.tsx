import type { Competition, CompetitionCapabilities, ProviderStatus } from '@courtside/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, CircleAlert, ExternalLink, Minus, RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader, Section } from '@/components/common/Section';
import { apiGet } from '@/services/api';

const CAPABILITY_LABELS: Array<[keyof CompetitionCapabilities, string]> = [
  ['scores', 'Scores'],
  ['scheduleByDate', 'By date'],
  ['liveClock', 'Live clock'],
  ['periodScores', 'Quarters'],
  ['boxScore', 'Box score'],
  ['playByPlay', 'Play-by-play'],
  ['standings', 'Standings'],
  ['rosters', 'Rosters'],
  ['playerStats', 'Player stats'],
];

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 border border-court-border bg-court-card px-4 py-3 text-sm">
      <span className="flex items-center gap-2 text-court-muted">
        <CircleAlert className="size-4 text-court-live" aria-hidden /> {message}
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded px-2 py-1 font-medium text-court-sky transition-colors hover:bg-court-bg-2"
      >
        <RefreshCw className="size-3.5" aria-hidden /> Retry
      </button>
    </div>
  );
}

function SkeletonRows({ rows }: { rows: number }) {
  return (
    <div className="space-y-px" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-11 animate-pulse bg-court-card" />
      ))}
    </div>
  );
}

function CompetitionMatrix() {
  const q = useQuery({ queryKey: ['leagues'], queryFn: ({ signal }) => apiGet<Competition[]>('/leagues', signal) });
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;

  return (
    <div className="overflow-x-auto border border-court-border">
      <table className="w-full min-w-[760px] text-sm">
        <caption className="sr-only">Features supported per competition</caption>
        <thead className="bg-court-bg-2 text-[11px] uppercase tracking-wider text-court-muted">
          <tr>
            <th scope="col" className="sticky left-0 bg-court-bg-2 px-3 py-2 text-left font-semibold">Competition</th>
            {CAPABILITY_LABELS.map(([, label]) => (
              <th key={label} scope="col" className="px-2 py-2 text-center font-semibold">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {q.data.data.map((c) => (
            <tr key={c.id} className="border-t border-court-border transition-colors hover:bg-court-card/60">
              <th scope="row" className="sticky left-0 bg-court-bg px-3 py-2 text-left font-medium">
                <div>{c.name}</div>
                <div className="text-xs font-normal text-court-muted">
                  {c.region} · {c.currentSeason} · via {c.primaryProvider}
                </div>
              </th>
              {CAPABILITY_LABELS.map(([key, label]) => (
                <td key={key} className="px-2 py-2 text-center">
                  {c.capabilities[key] ? (
                    <Check className="mx-auto size-4 text-court-ok" aria-label={`${label}: supported`} />
                  ) : (
                    <Minus className="mx-auto size-4 text-court-border" aria-label={`${label}: not available`} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProviderRow({ p }: { p: ProviderStatus }) {
  const state = !p.enabled ? 'Disabled' : !p.configured ? 'Not configured' : p.probe?.ok ? 'Reachable' : 'Unreachable';
  const tone =
    state === 'Reachable' ? 'text-court-ok' : state === 'Unreachable' ? 'text-court-live' : 'text-court-muted';
  return (
    <li className="grid gap-2 border-t border-court-border px-4 py-3 first:border-t-0 sm:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{p.name}</span>
          {!p.official && (
            <span className="rounded-sm bg-court-amber/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-court-amber">
              Unofficial
            </span>
          )}
        </div>
        <p className="mt-0.5 text-sm text-court-muted">{p.role}</p>
        <p className="mt-1 text-xs text-court-muted">
          Limit: {p.rateLimit}
          {p.notes.length > 0 && <> · {p.notes.join(' ')}</>}
        </p>
        {p.attribution && (
          <a
            href={p.attribution.url}
            target="_blank"
            rel="noopener"
            className="mt-1 inline-flex items-center gap-1 text-xs text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky"
          >
            {p.attribution.label} <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
      </div>
      <div className="text-sm sm:text-right">
        <div className={`font-semibold ${tone}`}>{state}</div>
        {p.probe && (
          <div className="text-xs text-court-muted tabular">
            {p.probe.ok ? `${p.probe.latencyMs} ms · ` : ''}
            {p.probe.message}
          </div>
        )}
      </div>
    </li>
  );
}

function ProviderList() {
  const q = useQuery({
    queryKey: ['providers', 'probe'],
    queryFn: ({ signal }) => apiGet<ProviderStatus[]>('/providers?probe=true', signal),
    staleTime: 5 * 60_000,
  });
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  return (
    <ul className="border border-court-border bg-court-bg-2">
      {q.data.data.map((p) => (
        <ProviderRow key={p.id} p={p} />
      ))}
    </ul>
  );
}

export default function DataSourcesPage() {
  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-court-muted">
        <Link to="/settings" className="hover:text-court-text hover:underline">Settings</Link>
        <span className="mx-1.5 text-court-faint">/</span>
        <span className="text-court-text">Data sources</span>
      </nav>
      <PageHeader
        title="Data sources"
        subtitle="CourtSide combines several free providers. Each competition shows only the features its provider genuinely supplies. Nothing is estimated or invented."
      />
      <div className="space-y-8">
        <Section title="Coverage by competition">
          <CompetitionMatrix />
        </Section>
        <Section title="Providers · live status">
          <ProviderList />
        </Section>
      </div>
    </div>
  );
}
