import type { Ref, SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> }) {
  return (
    <select
      className={cn(
        'h-11 w-full rounded-xl border border-border/70 bg-card px-3.5 text-base text-foreground shadow-sm outline-none transition-all focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive sm:h-10 sm:text-sm',
        className,
      )}
      {...props}
    />
  );
}
