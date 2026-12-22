import { cn } from '@/lib/utils';

type SkeletonCanhotosProps = {
  /** Quantos cartões esqueleto desenhar. */
  count?: number;
  className?: string;
};

/** Esqueleto visual de linhas: cartões arredondados pulsando enquanto os dados chegam. */
export function SkeletonCanhotos({ count = 4, className }: SkeletonCanhotosProps) {
  return (
    <div aria-hidden="true" className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: count }, (_, row) => (
        <div
          key={row}
          className="grid h-16 grid-cols-[4.25rem_1fr] items-center gap-3 rounded-2xl border border-border/60 bg-card p-2 shadow-sm motion-safe:animate-pulse"
        >
          <div className="h-full rounded-xl bg-secondary/80" />
          <div className="flex flex-col gap-2">
            <div className="h-3 w-2/3 rounded-full bg-secondary/80" />
            <div className="h-2.5 w-1/3 rounded-full bg-secondary/60" />
          </div>
        </div>
      ))}
    </div>
  );
}
