import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type CarimboProps = HTMLAttributes<HTMLSpanElement> & {
  /** `ok`: PAGO / CONFERE (verde). `danger`: DIVERGE (vermelho de perigo). */
  tone: 'ok' | 'danger';
};

/** Veredito binário em pílula arredondada e suave. */
export function Carimbo({ tone, className, children, ...props }: CarimboProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold tracking-normal shadow-sm',
        tone === 'ok'
          ? 'border-success/25 bg-success-soft text-success'
          : 'border-destructive/25 bg-destructive-soft text-destructive',
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
