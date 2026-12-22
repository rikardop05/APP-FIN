'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_GROUPS, activeNavItemHref } from './nav-items';
import { SignOutButton } from './sign-out-button';
import { ThemeToggle } from './theme-toggle';
import type { Theme } from './theme';

const GROUP_HEADING_CLASS =
  'px-3 pb-1 pt-4 text-xs font-medium text-sidebar-muted';

/**
 * Navegação lateral da Mesa de Planejamento: cartão flutuante verde-petróleo, itens em pílulas
 * e a marca com ícone arredondado. Visível a partir de `md`; abaixo disso quem navega é o BottomNav.
 */
export function SidebarNav({ theme }: { theme: Theme }) {
  const pathname = usePathname();
  const activeHref = activeNavItemHref(pathname);

  return (
    <nav
      aria-label="Navegação principal"
      className="hidden shrink-0 p-4 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[2rem] bg-sidebar p-3 text-sidebar-foreground shadow-float">
        <div className="guilhoche-ink mb-3 flex items-center gap-3 rounded-2xl px-3 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-foreground text-sidebar">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-tight text-sidebar-foreground">APPFIN</span>
        </div>
        <div className="flex flex-col gap-0.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.key} className="flex flex-col gap-0.5">
              <h2 className={GROUP_HEADING_CLASS}>{group.label}</h2>
              {group.items.map((item) => {
                const active = item.href === activeHref;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-foreground',
                      active
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                        : 'text-sidebar-muted hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-auto flex flex-col gap-2 border-t border-sidebar-border/70 pt-3">
          <ThemeToggle variant="sidebar" initialTheme={theme} />
          <div className="px-3">
            <SignOutButton variant="sidebar" />
          </div>
        </div>
      </div>
    </nav>
  );
}
