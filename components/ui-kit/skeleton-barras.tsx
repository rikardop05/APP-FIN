import { cn } from '@/lib/utils';

type SkeletonBarrasProps = {
  /** Quantas barras desenhar (as larguras alternam: cheia, 2/3, 1/2). */
  count?: number;
  className?: string;
};

const WIDTHS = ['w-full', 'w-2/3', 'w-1/2'] as const;

/** Esqueleto visual de barras arredondadas para blocos de formulário. */
export function SkeletonBarras({ count = 3, className }: SkeletonBarrasProps) {
  return (
    <div aria-hidden="true" className={cn('flex flex-col gap-3', className)}>
      {Array.from({ length: count }, (_, bar) => (
        <div key={bar} className={cn('h-3 rounded-full bg-secondary/80 motion-safe:animate-pulse', WIDTHS[bar % WIDTHS.length])} />
      ))}
    </div>
  );
}
