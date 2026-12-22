'use client';

import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { themeCookie, THEME_COLOR, type Theme } from './theme';

type ThemeToggleProps = {
  /** `sidebar`: sobre a navegação lateral (desktop). `panel`: dentro do painel "Mais" (celular). */
  variant: 'sidebar' | 'panel';
  /** Tema lido do cookie no servidor: o primeiro quadro já marca o certo. */
  initialTheme: Theme;
};

const OPTIONS: Array<{ theme: Theme; label: string; Icon: typeof Moon }> = [
  { theme: 'light', label: 'Claro', Icon: Sun },
  { theme: 'dark', label: 'Escuro', Icon: Moon },
];

/** Seletor de tema: Claro (padrão) ou Escuro, em controle segmentado arredondado. */
export function ThemeToggle({ variant, initialTheme }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  function choose(next: Theme) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    document.cookie = themeCookie(next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[next]);
  }

  return (
    <div role="group" aria-label="Tema" className={cn('flex flex-col gap-1', variant === 'sidebar' && 'px-2 pb-2')}>
      <span className={cn('px-1 text-xs', variant === 'sidebar' ? 'text-sidebar-muted' : 'text-muted-foreground')}>Tema</span>
      <div className={cn('grid grid-cols-2 gap-1 rounded-full p-1', variant === 'sidebar' ? 'bg-sidebar-foreground/10' : 'bg-secondary/80')}>
        {OPTIONS.map(({ theme: option, label, Icon }) => {
          const pressed = theme === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={pressed}
              onClick={() => choose(option)}
              className={cn(
                'flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2',
                variant === 'sidebar'
                  ? cn(
                      'focus-visible:ring-sidebar-foreground',
                      pressed
                        ? 'bg-sidebar-foreground text-sidebar shadow-sm'
                        : 'text-sidebar-muted hover:text-sidebar-foreground',
                    )
                  : cn(
                      'focus-visible:ring-ring',
                      pressed ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground',
                    ),
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
