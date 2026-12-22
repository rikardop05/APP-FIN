import type { HTMLAttributes, ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

type FaixaProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  /** `danger` só para erro e divergência; `attention` para o que pede conferência. */
  tone?: 'info' | 'ok' | 'attention' | 'danger';
  title?: ReactNode;
};

const ICON = { info: Info, ok: CheckCircle2, attention: AlertTriangle, danger: AlertCircle } as const;

const TONE: Record<NonNullable<FaixaProps['tone']>, string> = {
  info: 'border-border/70 bg-secondary/70',
  ok: 'border-success/25 bg-success-soft',
  attention: 'border-warning/30 bg-warning-soft',
  danger: 'border-destructive/30 bg-destructive-soft',
};

const ICON_TONE: Record<NonNullable<FaixaProps['tone']>, string> = {
  info: 'text-primary',
  ok: 'text-success',
  attention: 'text-warning',
  danger: 'text-destructive',
};

/** Faixa de aviso em cartão arredondado suave, com ícone e texto na tinta. */
export function Faixa({ tone = 'info', title, className, children, ...props }: FaixaProps) {
  const Icon = ICON[tone];
  return (
    <div
      className={cn('flex gap-3 rounded-2xl border p-3.5 text-sm text-foreground shadow-sm', TONE[tone], className)}
      {...props}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', ICON_TONE[tone])} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}
