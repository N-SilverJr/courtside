import type { Highlight } from '@courtside/shared';
import { ExternalLink, Play } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '@/hooks/useNow';
import { relativeTime } from '@/utils/format';

const duration = (s: number | null) => (s === null ? null : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

function Clip({ h }: { h: Highlight }) {
  const now = useNow(60_000);
  const [imgOk, setImgOk] = useState(true);
  return (
    <a href={h.url} target="_blank" rel="noopener noreferrer" className="group block border border-court-border bg-court-bg-2 transition-colors hover:border-court-border-strong">
      <div className="relative aspect-video overflow-hidden bg-court-raised">
        {h.thumbnailUrl && imgOk && (
          <img src={h.thumbnailUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setImgOk(false)} className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        )}
        <span aria-hidden className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-transform group-hover:scale-110">
            <Play className="ml-0.5 size-5 fill-current" />
          </span>
        </span>
        {duration(h.durationSeconds) && (
          <span className="absolute bottom-1.5 right-1.5 rounded-xs bg-black/75 px-1.5 py-0.5 text-2xs font-semibold text-white tabular">{duration(h.durationSeconds)}</span>
        )}
      </div>
      <div className="p-3">
        <p className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-court-amber-soft">{h.title}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-court-faint">
          <span className="font-semibold text-court-muted">{h.publisher}</span>
          {h.publishedAt && <span>· {relativeTime(h.publishedAt, now)}</span>}
          <ExternalLink className="ml-auto size-3" aria-label="Opens on the publisher's site" />
        </p>
      </div>
    </a>
  );
}

/** Official clips, opened on the publisher's site. */
export function HighlightsList({ items }: { items: Highlight[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((h) => (
        <Clip key={h.id} h={h} />
      ))}
    </div>
  );
}
