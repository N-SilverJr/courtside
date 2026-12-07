import type { Game } from '@courtside/shared';
import { useTimezone } from '@/stores/preferencesStore';
import { dateKeyInZone, formatLongDate } from '@/utils/format';
import { GameRow } from './GameRow';

/** Games grouped under local-date headings (in the user's timezone). */
export function GamesByDate({ games, newestFirst = false }: { games: Game[]; newestFirst?: boolean }) {
  const tz = useTimezone();
  const groups = new Map<string, Game[]>();
  const sorted = [...games].sort((a, b) => (newestFirst ? b.startTime.localeCompare(a.startTime) : a.startTime.localeCompare(b.startTime)));
  for (const g of sorted) {
    const k = dateKeyInZone(new Date(g.startTime), tz);
    groups.set(k, [...(groups.get(k) ?? []), g]);
  }
  return (
    <div className="space-y-3">
      {[...groups].map(([key, list]) => (
        <section key={key} aria-label={key} className="border border-court-border bg-court-bg-2">
          <h3 className="flex h-9 items-center justify-between border-b border-court-border bg-court-card/50 px-3 text-xs font-bold uppercase tracking-wide">
            {formatLongDate(new Date(list[0].startTime), tz)}
            <span className="text-2xs font-semibold text-court-faint tabular">{list.length}</span>
          </h3>
          {list.map((g) => (
            <GameRow key={g.id} game={g} />
          ))}
        </section>
      ))}
    </div>
  );
}
