import { cn } from '@/utils/cn';

/** Compact pill-group filter (radio semantics). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('no-scrollbar flex gap-1 overflow-x-auto', className)}>
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border px-3 text-xs font-semibold transition-colors',
              checked
                ? 'border-court-amber bg-court-amber/10 text-court-amber'
                : 'border-court-border text-court-muted hover:border-court-border-strong hover:text-court-text',
            )}
          >
            {o.label}
            {o.count !== undefined && <span className="tabular text-court-faint">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
