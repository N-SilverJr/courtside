import { Search, X } from 'lucide-react';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

const field =
  'h-10 w-full rounded-sm border border-court-border bg-court-bg px-3 text-sm text-court-text placeholder:text-court-faint transition-colors hover:border-court-border-strong focus:border-court-sky focus:outline-none';

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(field, className)} {...rest} />;
});

export const SearchInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { onClear?: () => void }
>(function SearchInput({ className, onClear, value, ...rest }, ref) {
  return (
    <div className={cn('relative', className)}>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-court-faint" />
      <input ref={ref} type="search" value={value} className={cn(field, 'pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden')} {...rest} />
      {onClear && value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={onClear}
          className="absolute right-2 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-xs text-court-muted hover:text-court-text"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
});

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(field, 'appearance-none bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pr-8', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
      {...rest}
    >
      {children}
    </select>
  );
}

/** Labelled form row. */
export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold">{label}</label>
      {children}
      {hint && <p className="text-xs text-court-muted">{hint}</p>}
    </div>
  );
}

/** Accessible switch (role=switch). */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <label htmlFor={id} className={cn('text-sm font-semibold', disabled && 'text-court-faint')}>{label}</label>
        {description && <p id={`${id}-d`} className="text-xs text-court-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-d` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40',
          checked ? 'border-court-amber bg-court-amber' : 'border-court-border-strong bg-court-raised',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'inline-block size-3.5 rounded-full bg-court-text shadow transition-transform',
            checked ? 'translate-x-[18px] bg-court-bg' : 'translate-x-[2px]',
          )}
        />
      </button>
    </div>
  );
}
