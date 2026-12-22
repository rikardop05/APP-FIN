import type { HTMLAttributes } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: 'neutral' | 'success' | 'warning' | 'danger';
};

const ICON = { success: Check, warning: AlertTriangle, danger: X } as const;

/** Etiqueta curta de estado em pílula suave. */
export function Badge({ className, variant = 'neutral', children, ...props }: BadgeProps) {
  const Icon = variant === 'neutral' ? null : ICON[variant];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold',
        variant === 'neutral' && 'border-border/70 bg-secondary text-secondary-foreground',
        variant === 'success' && 'border-transparent bg-success-soft text-success',
        variant === 'warning' && 'border-transparent bg-warning-soft text-warning',
        variant === 'danger' && 'border-transparent bg-destructive-soft text-destructive',
        className,
      )}
      {...props}
    >
      {Icon ? <Icon className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
