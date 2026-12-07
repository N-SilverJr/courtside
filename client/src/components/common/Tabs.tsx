import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  disabled?: boolean;
  /** Optional reason shown as a tooltip when disabled. */
  hint?: string;
}

/**
 * Accessible tablist (WAI-ARIA tabs pattern): arrow keys / Home / End move
 * focus and selection. Underline style suited to dense sports pages.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
  id,
}: {
  id?: string;
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = items.filter((i) => !i.disabled);

  function onKeyDown(e: KeyboardEvent) {
    const idx = enabled.findIndex((i) => i.id === value);
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = (idx + 1) % enabled.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = enabled.length - 1;
    if (next === null) return;
    e.preventDefault();
    const target = enabled[next];
    onChange(target.id);
    refs.current[items.indexOf(target)]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('no-scrollbar flex gap-1 overflow-x-auto border-b border-court-border', className)}
    >
      {items.map((item, i) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${baseId}-tab-${item.id}`}
            aria-selected={selected}
            aria-controls={`${baseId}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            title={item.disabled ? item.hint : undefined}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative h-10 shrink-0 px-3 text-sm font-semibold transition-colors',
              selected ? 'text-court-text' : 'text-court-muted hover:text-court-text',
              item.disabled && 'cursor-not-allowed text-court-faint line-through decoration-court-faint/60 hover:text-court-faint',
            )}
          >
            {item.label}
            <span
              aria-hidden
              className={cn(
                'absolute inset-x-2 -bottom-px h-0.5 transition-colors',
                selected ? 'bg-court-amber' : 'bg-transparent',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

/** Pair with <Tabs id={tabsId}>. */
export function TabPanel({ tabsId, id, children, className }: { tabsId: string; id: string; children: ReactNode; className?: string }) {
  return (
    <div
      role="tabpanel"
      id={`${tabsId}-panel-${id}`}
      aria-labelledby={`${tabsId}-tab-${id}`}
      tabIndex={0}
      className={cn('animate-fade-in pt-4', className)}>
      {children}
    </div>
  );
}
