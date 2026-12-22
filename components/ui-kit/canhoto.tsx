import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Picote } from './picote';
import { Selo } from './selo';
import type { SeloTone } from './carne';

type CanhotoProps = {
  /** `li` dentro de lista, `article`/`div` fora dela. */
  as?: 'li' | 'div' | 'article';
  id?: string;
  /** Nome da região (article): "Linha 5, PADARIA X". */
  ariaLabel?: string;
  /** Coluna do canhoto (esquerda): em geral `<Parcela />`, ou a data. */
  stub?: ReactNode;
  /** Estados em selo com letra (um ou mais). */
  marcas?: Array<{ label: string; tone?: SeloTone; letter?: string }>;
  /** Um estado só (atalho de `marcas`). */
  marca?: { label: string; tone?: SeloTone; letter?: string };
  /** Canhoto ainda PRESO (parcela futura): atenuado e tracejado. */
  preso?: boolean;
  /** Valor, alinhado à direita (use `<Money />`). */
  valor?: ReactNode;
  /** Linha selecionada (edição em lote): contorno e talão na cor de identidade. */
  selecionado?: boolean;
  /** Régua na cor do tom: linha que pede atenção (o selo diz o porquê). */
  destaque?: 'attention' | 'danger';
  /** Faixa abaixo do canhoto, na largura toda (ex.: o editor da linha). */
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Canhoto moderno da Mesa de Planejamento: um cartão arredondado com talão em bloco suave à
 * esquerda, corpo e valor à direita. Preso = tracejado e mais discreto.
 */
export function Canhoto({
  as: Tag = 'div',
  id,
  ariaLabel,
  stub,
  marcas: marcasProp,
  marca,
  preso = false,
  valor,
  destaque,
  selecionado = false,
  footer,
  children,
  className,
}: CanhotoProps) {
  const marcas = marca ? [marca, ...(marcasProp ?? [])] : marcasProp;
  return (
    <Tag
      id={id}
      aria-label={ariaLabel}
      data-canhoto=""
      className={cn(
        'group flex flex-col rounded-2xl border bg-card shadow-card transition-all duration-200',
        preso
          ? 'border-dashed border-input/70 bg-card/70 text-muted-foreground'
          : 'border-border/70 hover:shadow-soft',
        destaque === 'attention' && 'border-warning/60',
        destaque === 'danger' && 'border-destructive/60',
        selecionado && 'border-primary ring-2 ring-primary/20',
        className,
      )}
    >
      <div className="grid min-h-11 grid-cols-[4.25rem_auto_minmax(0,1fr)] items-stretch p-1.5 sm:grid-cols-[4.5rem_auto_minmax(0,1fr)_auto] sm:p-2">
        <div
          data-canhoto-stub=""
          className={cn(
            'num flex items-center justify-center rounded-xl bg-secondary/75 px-2 py-2 text-sm sm:py-0',
            selecionado && 'bg-primary/15 text-primary',
          )}
        >
          {stub}
        </div>
        <Picote orientation="vertical" className="mx-2" />
        <div className="flex min-w-0 flex-col justify-center gap-1 px-1 py-2 sm:gap-0.5 sm:py-0.5">
          {children}
          {marcas && marcas.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {marcas.map((marcaItem) => (
                <Selo key={marcaItem.label} tone={marcaItem.tone} label={marcaItem.label} letter={marcaItem.letter} />
              ))}
            </div>
          ) : null}
        </div>
        {valor !== undefined ? (
          <div className="num col-start-3 self-end px-2 pb-2 text-right text-base font-semibold sm:col-start-auto sm:flex sm:items-center sm:self-center sm:pb-0 sm:text-lg">
            {valor}
          </div>
        ) : null}
      </div>
      {footer ? (
        <>
          <div className="mx-2 border-t border-border/60" aria-hidden="true" />
          <div className="p-3 sm:p-4">{footer}</div>
        </>
      ) : null}
    </Tag>
  );
}
