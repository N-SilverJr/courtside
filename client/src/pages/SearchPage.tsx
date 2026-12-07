import type { SearchEntityType, SearchResult } from '@courtside/shared';
import { Clock, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EntityLogo } from '@/components/common/EntityLogo';
import { SearchInput } from '@/components/common/Inputs';
import { PartialWarning } from '@/components/common/ResponseMeta';
import { PageHeader, Section } from '@/components/common/Section';
import { SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { useSearch } from '@/hooks/useProfiles';
import { useLeagues } from '@/hooks/useLeagues';
import { useTimezone } from '@/stores/preferencesStore';
import { useRecentSearches } from '@/stores/recentSearchStore';

const GROUPS: Array<{ type: SearchEntityType; title: string }> = [
  { type: 'competition', title: 'Competitions' },
  { type: 'team', title: 'Teams' },
  { type: 'player', title: 'Players' },
  { type: 'game', title: "Today's matches" },
];

const hrefFor = (r: SearchResult) =>
  r.type === 'competition' ? `/leagues/${r.id}` : r.type === 'team' ? `/teams/${encodeURIComponent(r.id)}` : r.type === 'player' ? `/players/${encodeURIComponent(r.id)}` : `/games/${encodeURIComponent(r.id)}`;

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') ?? '';
  const [input, setInput] = useState(urlQ);
  const inputRef = useRef<HTMLInputElement>(null);
  const tz = useTimezone();
  const q = useSearch(urlQ, tz);
  const leagues = useLeagues();
  const recentTerms = useRecentSearches((s) => s.terms);
  const addRecent = useRecentSearches((s) => s.add);
  const removeRecent = useRecentSearches((s) => s.remove);
  const clearRecent = useRecentSearches((s) => s.clear);

  useEffect(() => inputRef.current?.focus(), []);

  // Debounce typing into the URL (shareable, back-button friendly).
  useEffect(() => {
    const t = setTimeout(() => {
      const v = input.trim();
      if (v === urlQ) return;
      setParams(v ? { q: v } : {}, { replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [input, urlQ, setParams]);

  const term = urlQ.trim();
  const results = q.data?.data ?? [];
  const logoFor = (r: SearchResult) => (r.type === 'competition' ? (leagues.data?.data.find((c) => c.id === r.id)?.logoUrl ?? null) : r.imageUrl);
  const stale = q.isPlaceholderData; // showing previous term's results while the new ones load

  return (
    <div className="max-w-3xl">
      <PageHeader title="Search" />
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim().length >= 2) {
            addRecent(input);
            setParams({ q: input.trim() }, { replace: true });
          }
        }}
      >
        <div className="relative mb-6">
          <SearchInput
            ref={inputRef}
            aria-label="Search teams, players, competitions and matches"
            placeholder="Teams, players, competitions, matches"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onClear={() => setInput('')}
            enterKeyHint="search"
            autoComplete="off"
          />
          {q.isFetching && term.length >= 2 && (
            <LoaderCircle aria-label="Searching" className="absolute right-10 top-1/2 size-4 -translate-y-1/2 animate-spin text-court-faint" />
          )}
        </div>
      </form>

      {term.length < 2 ? (
        recentTerms.length > 0 ? (
          <Section title="Recent searches" action={<button type="button" onClick={clearRecent} className="text-xs font-semibold text-court-muted hover:text-court-text">Clear</button>}>
            <ul className="border border-court-border bg-court-bg-2">
              {recentTerms.map((t) => (
                <li key={t} className="flex items-center border-t border-court-border first:border-t-0">
                  <button type="button" onClick={() => setInput(t)} className="flex flex-1 items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-court-card">
                    <Clock className="size-4 text-court-faint" aria-hidden /> {t}
                  </button>
                  <button type="button" aria-label={`Remove ${t} from recent searches`} onClick={() => removeRecent(t)} className="px-3 py-2.5 text-court-faint hover:text-court-text">
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        ) : (
          <EmptyState title="Search CourtSide" description="Find NBA, WNBA, college and EuroLeague teams and players, competitions, and today's matches. Press / anywhere to jump here." />
        )
      ) : (
        <div className={stale ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <PartialWarning meta={q.data?.meta} />
          {q.isPending && <SkeletonList rows={6} rowClassName="h-12" label="Searching" />}
          {q.isError && <ErrorState title="Search failed" description={q.error.message} onRetry={() => q.refetch()} />}
          {q.data && !stale && results.length === 0 && <EmptyState title={`No results for “${term}”`} description="Check the spelling, or try a team or player's surname." />}
          {results.length > 0 && (
            <div className="space-y-6">
              {GROUPS.map(({ type, title }) => {
                const list = results.filter((r) => r.type === type);
                if (!list.length) return null;
                return (
                  <Section key={type} title={title}>
                    <ul className="border border-court-border bg-court-bg-2">
                      {list.map((r) => (
                        <li key={r.id} className="border-t border-court-border first:border-t-0">
                          <Link to={hrefFor(r)} onClick={() => addRecent(term)} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-court-card">
                            <EntityLogo src={logoFor(r)} name={r.title} size="md" shape={r.type === 'player' ? 'circle' : 'square'} />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold">{r.title}</span>
                              {r.subtitle && <span className="block truncate text-xs text-court-muted">{r.subtitle}</span>}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Section>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
