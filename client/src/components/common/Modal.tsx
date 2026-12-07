import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { IconButton } from './Button';

/**
 * Modal built on native <dialog>: focus trapping, Esc to close and the
 * inert background come from the browser. Bottom sheet on mobile.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // backdrop click
      }}
      aria-labelledby="modal-title"
      className={cn(
        'm-0 mt-auto w-full max-w-none border border-court-border bg-court-bg-2 p-0 text-court-text backdrop:bg-black/70',
        'sm:m-auto sm:w-[min(32rem,calc(100vw-2rem))] sm:rounded-md',
        'open:animate-slide-up',
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-court-border px-4 py-2.5">
        <h2 id="modal-title" className="display text-lg font-bold">{title}</h2>
        <IconButton label="Close" onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      <div className="max-h-[70dvh] overflow-y-auto px-4 py-4 text-sm">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-court-border px-4 py-3 pb-safe">{footer}</div>}
    </dialog>
  );
}
