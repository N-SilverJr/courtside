import { cn } from '@/utils/cn';

export interface Tile {
  label: string;
  value: string;
  hint?: string;
}

const COLS = { 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-3 lg:grid-cols-4' } as const;

/** Compact stat tiles: the right form for a handful of headline numbers. */
export function StatTiles({ tiles, cols = 4, className }: { tiles: Tile[]; cols?: keyof typeof COLS; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-2', COLS[cols], className)}>
      {tiles.map((t) => (
        <div key={t.label} className="border border-court-border bg-court-bg-2 px-3 py-3">
          <dt className="eyebrow">{t.label}</dt>
          <dd className="display mt-1 text-2xl font-bold leading-none tabular">{t.value}</dd>
          {t.hint && <dd className="mt-1 text-2xs text-court-faint">{t.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
