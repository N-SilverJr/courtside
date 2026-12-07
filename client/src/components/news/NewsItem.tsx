import type { NewsArticle } from '@courtside/shared';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/utils/cn';
import { relativeTime } from '@/utils/format';

/** Headline row linking to the publisher (never republishes the article). */
export function NewsItem({ article: a, compact = false }: { article: NewsArticle; compact?: boolean }) {
  const now = useNow(60_000);
  const [imgOk, setImgOk] = useState(true);
  return (
    <a
      href={a.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex gap-3 border-t border-court-border px-3 py-3 transition-colors first:border-t-0 hover:bg-court-card"
    >
      {a.imageUrl && imgOk ? (
        <img
          src={a.imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className={cn('shrink-0 rounded-xs bg-court-card object-cover', compact ? 'h-14 w-20' : 'h-20 w-28 sm:h-24 sm:w-36')}
        />
      ) : (
        <div aria-hidden className={cn('shrink-0 rounded-xs border border-court-border bg-court-raised', compact ? 'h-14 w-20' : 'h-20 w-28 sm:h-24 sm:w-36')} />
      )}
      <div className="min-w-0 flex-1">
        <h3 className={cn('font-semibold leading-snug group-hover:text-court-amber-soft', compact ? 'line-clamp-2 text-sm' : 'line-clamp-3 text-sm sm:text-base')}>
          {a.headline}
        </h3>
        {!compact && a.summary && <p className="mt-1 line-clamp-2 text-sm text-court-muted">{a.summary}</p>}
        <p className="mt-1 flex items-center gap-1.5 text-xs text-court-faint">
          <span className="font-semibold text-court-muted">{a.publisher}</span>
          {a.publishedAt && (
            <>
              <span aria-hidden>·</span>
              <time dateTime={a.publishedAt}>{relativeTime(a.publishedAt, now)}</time>
            </>
          )}
          <ExternalLink className="ml-auto size-3 opacity-0 transition-opacity group-hover:opacity-100" aria-label="Opens the publisher's site" />
        </p>
      </div>
    </a>
  );
}
