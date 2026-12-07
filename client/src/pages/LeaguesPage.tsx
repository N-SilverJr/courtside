import type { Competition, CompetitionCategory } from '@courtside/shared';
import { useMemo, useState } from 'react';
import { SearchInput } from '@/components/common/Inputs';
import { PageHeader, Section } from '@/components/common/Section';
import { SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { CompetitionRow } from '@/components/leagues/CompetitionCard';
import { useLeagues } from '@/hooks/useLeagues';

const GROUPS: Array<{ title: string; categories: CompetitionCategory[] }> = [
  { title: 'North America', categories: ['nba', 'wnba', 'ncaa'] },
  { title: 'Europe', categories: ['euroleague'] },
  { title: 'International', categories: ['fiba'] },
  { title: 'More leagues', categories: ['other'] },
];

export default function LeaguesPage() {
  const q = useLeagues();
  const [term, setTerm] = useState('');

  const filtered = useMemo(() => {
    const t = term.trim().toLowerCase();
    const all = q.data?.data ?? [];
    return t ? all.filter((c) => [c.name, c.shortName, c.region].some((v) => v.toLowerCase().includes(t))) : all;
  }, [q.data, term]);

  return (
    <div>
      <PageHeader title="Leagues" subtitle="Competitions with free data coverage. Star a league to follow it." />
      <SearchInput
        placeholder="Filter competitions"
        aria-label="Filter competitions"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onClear={() => setTerm('')}
        className="mb-6 max-w-md"
      />

      {q.isPending && <SkeletonList rows={8} rowClassName="h-14" />}
      {q.isError && <ErrorState description={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && filtered.length === 0 && <EmptyState title="No competitions match" description={`Nothing found for “${term}”.`} />}

      {q.data && (
        <div className="space-y-8">
          {GROUPS.map((g) => {
            const items: Competition[] = filtered.filter((c) => g.categories.includes(c.category));
            if (items.length === 0) return null;
            return (
              <Section key={g.title} title={g.title}>
                <div className="border border-court-border bg-court-bg-2">
                  {items.map((c) => (
                    <CompetitionRow key={c.id} competition={c} />
                  ))}
                </div>
              </Section>
            );
          })}
        </div>
      )}
    </div>
  );
}
