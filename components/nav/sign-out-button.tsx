'use client';

import { useTransition } from 'react';
import { LogOut } from 'lucide-react';

import { signOutAction } from '@/app/(auth)/logout/actions';
import { clearOfflineCache } from '@/components/pwa/pwa-register';
import { cn } from '@/lib/utils';

type SignOutButtonProps = {
  /** `sidebar`: linha da barra lateral (desktop). `tile`: bloco do menu "Mais" (celular). */
  variant: 'sidebar' | 'tile';
};

/** Botão "Sair": primeiro apaga o cache offline do aparelho, depois encerra a sessão. */
export function SignOutButton({ variant }: SignOutButtonProps) {
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      await clearOfflineCache();
      await signOutAction();
    });
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className={cn(
        variant === 'sidebar'
          ? 'flex min-h-11 w-full items-center gap-3 rounded-full px-3 text-sm font-medium text-sidebar-muted transition-colors hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-foreground disabled:opacity-50'
          : 'flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-border/70 bg-card px-2 py-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
      )}
    >
      <LogOut className={variant === 'sidebar' ? 'h-4 w-4 shrink-0' : 'h-5 w-5'} aria-hidden="true" />
      {pending ? 'Saindo…' : 'Sair'}
    </button>
  );
}
