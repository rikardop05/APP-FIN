import Link from 'next/link';
import type { ComponentType } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

type EmptyStateAction =
  | { label: string; href: string; onClick?: never }
  | { label: string; onClick: () => void; href?: never };

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  action: EmptyStateAction;
  className?: string;
};

/** Estado vazio em cartão arredondado, com ícone em bloco suave e ação clara. */
export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center shadow-sm',
        className,
      )}
    >
      {Icon ? (
        <span className="rounded-2xl bg-secondary p-3">
          <Icon className="h-8 w-8 text-primary" aria-hidden="true" />
        </span>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description ? (
          <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {'onClick' in action ? (
        <Button className="mt-2" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : (
        <Link
          href={action.href}
          className="mt-2 inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 sm:h-10"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
