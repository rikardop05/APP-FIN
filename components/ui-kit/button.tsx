import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost';
  size?: 'sm' | 'md';
};

/**
 * Botão base da Mesa de Planejamento: pílula arredondada, sombra suave e alvo de toque de 44px
 * no celular (`h-11`), compacto a partir de `sm` (40px, ou 36px no tamanho `sm`).
 */
export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full border font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        size === 'sm'
          ? 'h-11 min-w-11 px-4 text-xs sm:h-9 sm:min-w-0'
          : 'h-11 px-5 text-sm sm:h-10',
        variant === 'primary' &&
          'border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 disabled:border-border disabled:bg-secondary disabled:text-muted-foreground disabled:opacity-100 aria-disabled:border-border aria-disabled:bg-secondary aria-disabled:text-muted-foreground aria-disabled:hover:bg-secondary',
        variant === 'secondary' &&
          'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        variant === 'outline' &&
          'border-border bg-card text-foreground shadow-sm hover:bg-secondary/60',
        variant === 'destructive' &&
          'border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
        variant === 'ghost' &&
          'border-transparent text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
        className,
      )}
      {...props}
    />
  );
}
