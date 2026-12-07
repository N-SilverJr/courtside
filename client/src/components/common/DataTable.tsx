import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface Column<Row> {
  key: string;
  header: string;
  /** Full name for screen readers / tooltip, e.g. "Rebounds" for "REB". */
  title?: string;
  cell: (row: Row) => ReactNode;
  /** Value used for sorting; null/undefined sort last. Omit to make unsortable. */
  sortValue?: (row: Row) => number | string | null | undefined;
  align?: 'left' | 'right' | 'center';
  /** Keep visible while scrolling horizontally. */
  sticky?: boolean;
  className?: string;
}

/**
 * Compact, sortable statistics table. Horizontal scroll with a sticky first
 * column on small screens; tabular numerals; keyboard-sortable headers.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  initialSort,
  rowClassName,
  minWidth = 560,
  footer,
}: {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  caption: string;
  initialSort?: { key: string; dir: 'asc' | 'desc' };
  rowClassName?: (row: Row) => string | undefined;
  minWidth?: number;
  /** Optional totals row, one cell per column (keyed by column key). */
  footer?: Record<string, ReactNode>;
}) {
  const [sort, setSort] = useState(initialSort ?? null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const get = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va === vb) return 0;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      const cmp = va < vb ? -1 : 1;
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [rows, sort, columns]);

  function toggleSort(key: string) {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }));
  }

  const alignCls = (a?: Column<Row>['align']) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');

  return (
    <div className="overflow-x-auto border border-court-border">
      <table className="w-full border-collapse text-sm tabular" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-court-bg-2">
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={cn('eyebrow h-8 px-2 font-semibold', alignCls(c.align), c.sticky && 'sticky left-0 z-10 bg-court-bg-2', c.className)}
                >
                  {c.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(c.key)}
                      title={c.title ? `Sort by ${c.title}` : `Sort by ${c.header}`}
                      className={cn('inline-flex items-center gap-0.5 uppercase hover:text-court-text', active && 'text-court-amber')}
                    >
                      {c.header}
                      {active && (sort!.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                  ) : (
                    <span title={c.title}>{c.header}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={rowKey(row)} className={cn('group border-t border-court-border transition-colors hover:bg-court-card/70', rowClassName?.(row))}>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn('h-9 px-2 whitespace-nowrap', alignCls(c.align), c.sticky && 'sticky left-0 z-10 bg-court-bg transition-colors group-hover:bg-court-card', c.className)}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="border-t-2 border-court-border-strong bg-court-bg-2 font-bold">
              {columns.map((c) => (
                <td key={c.key} className={cn('h-9 whitespace-nowrap px-2', alignCls(c.align), c.sticky && 'sticky left-0 z-10 bg-court-bg-2', c.className)}>
                  {footer[c.key] ?? ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
