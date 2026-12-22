import type { Metadata } from 'next';

import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Entrar — APPFIN',
};

/**
 * Única página pública. Cartão arredondado centralizado sobre a mesa clara.
 */
export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-md rounded-[2rem] border border-border/70 bg-card p-6 shadow-float sm:p-8">
        <div className="mb-6 flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              <path d="M21 12H9" />
              <path d="m15 8 4 4-4 4" />
            </svg>
          </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">APPFIN</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Informe um e-mail autorizado e enviaremos um link de acesso.
          </p>
        </div>

        <LoginForm />
      </section>
    </main>
  );
}
