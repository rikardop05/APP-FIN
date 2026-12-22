import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { SidebarNav } from '@/components/nav/sidebar-nav';
import { BottomNav } from '@/components/nav/bottom-nav';
import { THEME_COOKIE, resolveTheme } from '@/components/nav/theme';

/**
 * Shell das telas autenticadas: navegação lateral flutuante no desktop, inferior em pílula no celular.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-[max(1rem,env(safe-area-inset-left))] focus:top-4 focus:z-50 focus:rounded-full focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-float focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Pular para o conteúdo
      </a>
      <SidebarNav theme={theme} />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 pb-[calc(var(--bottom-nav-h)+2rem)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-6 focus:outline-none sm:gap-8 sm:px-6 sm:pt-8 md:pb-12 md:pl-4 md:pr-8"
      >
        {children}
      </main>
      <BottomNav theme={theme} />
    </div>
  );
}
