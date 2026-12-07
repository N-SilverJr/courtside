import { Link } from 'react-router';
import { useAttributionStore } from '@/stores/attributionStore';

/**
 * Footer listing the providers whose data is on screen. Links are plain
 * (followable) anchors: SportScore's free tier requires a crawlable link.
 */
export function AttributionFooter() {
  const counts = useAttributionStore((s) => s.counts);
  const list = Object.values(counts).map((c) => c.attribution);

  return (
    <footer className="mt-12 border-t border-court-border px-4 py-5 text-xs text-court-faint">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2">
        {list.map((a) => (
          <a key={a.provider} href={a.url} target="_blank" rel="noopener" className="text-court-muted hover:text-court-text hover:underline">
            {a.label}
          </a>
        ))}
        <Link to="/settings/sources" className="hover:text-court-text hover:underline">
          About our data
        </Link>
        <span className="ml-auto">CourtSide · scores and stats are shown as supplied by providers</span>
      </div>
    </footer>
  );
}
