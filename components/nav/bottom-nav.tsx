'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_GROUPS, activeNavItemHref, type NavItem } from './nav-items';
import { SignOutButton } from './sign-out-button';
import { ThemeToggle } from './theme-toggle';
import type { Theme } from './theme';

const OVERFLOW_PANEL_ID = 'bottom-nav-overflow';

const TAB_CLASS =
  'relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

const TILE_CLASS =
  'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-3 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const GROUP_HEADING_CLASS =
  'col-span-full pt-1 text-xs font-semibold text-muted-foreground first:pt-0';

/**
 * Navegação inferior flutuante (celular): pílula arredondada com sombra suave, abas primárias
 * diretas e "Mais" abrindo um painel em folha arredondada com as mesmas seções da lateral.
 */
export function BottomNav({ theme }: { theme: Theme }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstOverflowLinkRef = useRef<HTMLAnchorElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const activeHref = activeNavItemHref(pathname);
  const primary = NAV_GROUPS.flatMap((group) => group.items).filter((item) => item.mobile === 'primary');
  const overflowGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.mobile === 'more'),
  })).filter((group) => group.items.length > 0);
  const overflowActive = overflowGroups.some((group) =>
    group.items.some((item) => item.href === activeHref),
  );

  function renderTile(item: NavItem, first: boolean) {
    const active = item.href === activeHref;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        ref={first ? firstOverflowLinkRef : undefined}
        href={item.href}
        onClick={() => setOpen(false)}
        aria-current={active ? 'page' : undefined}
        className={cn(
          TILE_CLASS,
          active
            ? 'border-primary/30 bg-primary/10 text-primary'
            : 'border-border/60 bg-card text-foreground hover:bg-secondary/60',
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
        {item.label}
      </Link>
    );
  }

  useEffect(() => {
    if (!open) return;
    firstOverflowLinkRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab' || panelRef.current === null) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (first === undefined || last === undefined) return;
      const active = document.activeElement;
      if (!panelRef.current.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  function closeAndReturnFocus() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Mais opções de navegação" className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            tabIndex={-1}
            onClick={closeAndReturnFocus}
            className="absolute inset-0 bg-foreground/35 backdrop-blur-sm"
          />
          <nav
            id={OVERFLOW_PANEL_ID}
            ref={panelRef}
            aria-label="Mais opções"
            className="absolute inset-x-3 bottom-[calc(var(--bottom-nav-h)+0.5rem)] max-h-[calc(100dvh-var(--bottom-nav-h)-1.5rem)] overflow-y-auto rounded-[1.75rem] rounded-2xl border border-border/70 bg-card p-4 shadow-float"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-sm font-semibold text-foreground">Mais opções</span>
              <button
                type="button"
                onClick={closeAndReturnFocus}
                aria-label="Fechar"
                className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {overflowGroups.map((group, groupIndex) => (
                <Fragment key={group.key}>
                  <p className={GROUP_HEADING_CLASS}>{group.label}</p>
                  {group.items.map((item, index) => renderTile(item, index === 0 && groupIndex === 0))}
                </Fragment>
              ))}
              <SignOutButton variant="tile" />
            </div>
            <div className="mt-4 border-t border-border/60 pt-4">
              <ThemeToggle variant="panel" initialTheme={theme} />
            </div>
          </nav>
        </div>
      ) : null}

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex h-16 items-center gap-1 rounded-full border border-border/70 bg-card/95 px-1.5 shadow-float backdrop-blur md:hidden"
      >
        {primary.map((item) => {
          const active = item.href === activeHref;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={cn(TAB_CLASS, active ? 'bg-secondary text-primary' : 'text-muted-foreground')}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {item.short ?? item.label}
            </Link>
          );
        })}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={OVERFLOW_PANEL_ID}
          className={cn(TAB_CLASS, open || overflowActive ? 'bg-secondary text-primary' : 'text-muted-foreground')}
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          Mais
        </button>
      </nav>
    </>
  );
}
