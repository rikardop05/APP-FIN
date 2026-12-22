/**
 * Estado de carregamento de toda rota de `app/(app)`: cartões arredondados pulsando enquanto o
 * servidor monta a página. `role="status"` + `aria-busy` + texto para leitor de tela; a animação
 * respeita `prefers-reduced-motion`.
 */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Carregando…</span>
      <div aria-hidden="true" className="h-9 w-52 rounded-full bg-secondary/80 motion-safe:animate-pulse" />
      <div aria-hidden="true" className="picote" />
      <div aria-hidden="true" className="flex flex-col gap-2">
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="grid h-16 grid-cols-[4.25rem_1fr] items-center gap-3 rounded-2xl border border-border/60 bg-card p-2 shadow-sm motion-safe:animate-pulse"
          >
            <div className="h-full rounded-xl bg-secondary/80" />
            <div className="flex flex-col gap-2">
              <div className="h-3 w-2/3 rounded-full bg-secondary/80" />
              <div className="h-2.5 w-1/3 rounded-full bg-secondary/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
