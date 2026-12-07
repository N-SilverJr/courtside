import { useState } from 'react';
import { cn } from '@/utils/cn';

const sizes = { xs: 'size-5 text-[8px]', sm: 'size-6 text-[9px]', md: 'size-8 text-[10px]', lg: 'size-12 text-sm', xl: 'size-16 text-base' };

/** Two-letter monogram from a name: "Boston Celtics" → "BC". */
export function monogram(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/**
 * Team / competition logo with a graceful monogram fallback when the provider
 * has no image or the image fails to load. Images are lazy-loaded.
 */
export function EntityLogo({
  src,
  name,
  size = 'md',
  shape = 'square',
  className,
  eager = false,
}: {
  src: string | null | undefined;
  name: string;
  size?: keyof typeof sizes;
  shape?: 'square' | 'circle';
  className?: string;
  /** Above-the-fold images: skip lazy loading. */
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const rounded = shape === 'circle' ? 'rounded-full' : 'rounded-xs';
  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
        className={cn(sizes[size], rounded, 'shrink-0 object-contain', className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        sizes[size],
        rounded,
        'inline-flex shrink-0 items-center justify-center border border-court-border bg-court-raised font-bold tracking-tight text-court-muted',
        className,
      )}
    >
      {monogram(name)}
    </span>
  );
}
