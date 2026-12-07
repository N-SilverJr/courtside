import { Newspaper } from 'lucide-react';
import { useState } from 'react';
import { MetaFreshness, PartialWarning } from '@/components/common/ResponseMeta';
import { PageHeader } from '@/components/common/Section';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SkeletonList } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/States';
import { NewsItem } from '@/components/news/NewsItem';
import { useNews, type NewsTag } from '@/hooks/useGames';

type Filter = 'all' | NewsTag;

export default function NewsPage() {
  const [tag, setTag] = useState<Filter>('all');
  const q = useNews(tag === 'all' ? undefined : tag, 40);

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="News"
        subtitle="Headlines from basketball publishers. Articles open on the publisher's site."
        actions={<MetaFreshness meta={q.data?.meta} onRefresh={() => q.refetch()} refreshing={q.isFetching} />}
      />
      <SegmentedControl<Filter>
        label="Filter news"
        value={tag}
        onChange={setTag}
        className="mb-4"
        options={[
          { value: 'all', label: 'All' },
          { value: 'nba', label: 'NBA' },
          { value: 'wnba', label: 'WNBA' },
          { value: 'ncaa', label: 'College' },
          { value: 'europe', label: 'Europe' },
          { value: 'international', label: 'International' },
        ]}
      />
      <PartialWarning meta={q.data?.meta} />
      {q.isPending && <SkeletonList rows={6} rowClassName="h-24" label="Loading news" />}
      {q.isError && <ErrorState title="News could not be loaded" description={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && q.data.data.length === 0 && <EmptyState icon={Newspaper} title="No headlines right now" description="Try another filter or check back later." />}
      {q.data && q.data.data.length > 0 && (
        <div className="border border-court-border bg-court-bg-2">
          {q.data.data.map((a) => (
            <NewsItem key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}
