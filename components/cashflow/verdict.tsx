import Link from 'next/link';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

import { Money, Selo } from '@/components/ui-kit';
import { cents, type Cents } from '@/lib/money';
import type { Competence } from '@/lib/date';

// Regra única do veredito dividido: a mesma do Painel (components/dashboard/presentation.ts).
import {
  DIVERGENCE_LINK_LABEL,
  DIVERGENCE_SELO_LABEL,
  verdictDivergence,
  verdictDivergenceText,
  type OverdueScenario,
} from '@/components/dashboard/presentation';
import type { CashflowProjection } from '@/lib/finance/cashflow';
import { cn } from '@/lib/utils';

import { competenceLong, competenceShort } from './labels';

type VerdictProps = {
  projection: CashflowProjection;
  /** Projeção sem os ajustes do "e se"; só presente quando há simulação ativa. */
  baseProjection: CashflowProjection | null;
  /** Faturas anteriores de competências anteriores e não marcadas como pagas; a projeção não as conta. */
  overdueUnpaidCents?: Cents;
  overdueUnpaidCompetences?: readonly Competence[];
  /** Segunda leitura (faturas anteriores não pagas descontadas); `undefined` com simulação ativa. */
  withOverdueStatements?: OverdueScenario;
};

/**
 * "Quando eu quebro?" — o número mais importante da tela. Vem direto de
 * `firstNegativeCompetence` (primeiro mês com FECHAMENTO negativo, não com
 * resultado negativo).
 *
 * `null` é uma resposta, e é dita com todas as letras — mas sempre acompanhada
 * da ressalva fixa abaixo: o motor só enxerga compromisso conhecido, então
 * "não fica negativo" quer dizer "não fica negativo COM O QUE ESTÁ CADASTRADO".
 * Um app que diz "você está bem" tendo olhado metade da despesa é pior que um
 * que não diz nada.
 */
export function Verdict({ projection, baseProjection, overdueUnpaidCents = cents(0), overdueUnpaidCompetences = [], withOverdueStatements }: VerdictProps) {
  const first = projection.firstNegativeCompetence;
  const firstMonth =
    first === null ? undefined : projection.months.find((month) => month.competence === first);
  const worst =
    projection.minClosingCents === null
      ? undefined
      : projection.months.find((month) => month.closingCents === projection.minClosingCents);

  // P1a: a principal não fica negativa, mas com as faturas anteriores não pagas ficaria: o veredito vira atenção.
  const divergence = verdictDivergence(first, withOverdueStatements, overdueUnpaidCompetences);

  return (
    <section
      aria-labelledby="fluxo-verdict-heading"
      className={cn(
        'flex flex-col gap-2 rounded-3xl border border-border/70 bg-card p-3 shadow-card sm:gap-3 sm:p-5',
        first !== null ? 'border-destructive/30 bg-destructive-soft' : divergence ? 'border-warning/40 bg-warning-soft' : 'border-border/70 bg-card',
      )}
    >
      <div className="flex items-start gap-3">
        {first === null && divergence ? (
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
        ) : first === null ? (
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-success" aria-hidden="true" />
        ) : (
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-destructive" aria-hidden="true" />
        )}
        <div className="flex flex-col gap-1">
          {divergence ? <Selo tone="attention" label={DIVERGENCE_SELO_LABEL} className="self-start" /> : null}
          <h2
            id="fluxo-verdict-heading"
            className="text-lg font-semibold text-foreground"
          >
            {divergence ? `Fica negativo em ${competenceShort(divergence.competence)}` : 'Quando o saldo fica negativo?'}
          </h2>
          {divergence ? null : first === null ? (
            <p className="text-base font-medium text-foreground">
              Com os compromissos cadastrados, o saldo não fica negativo nos próximos{' '}
              {projection.months.length} meses.
            </p>
          ) : (
            <p className="text-base font-medium text-destructive">
              O saldo fica negativo em {competenceLong(first)}
              {firstMonth ? (
                <>
                  , fechando o mês em <Money value={firstMonth.closingCents} />
                </>
              ) : null}
              .
            </p>
          )}
          {worst ? (
            <p className="text-sm text-muted-foreground">
              Pior fechamento da janela: <Money value={worst.closingCents} /> em{' '}
              {competenceShort(worst.competence)}.
            </p>
          ) : null}
          {overdueUnpaidCents > 0 && !divergence ? (
            <p className="text-sm text-foreground">
              Sem contar <Money value={overdueUnpaidCents} sign="never" /> de faturas anteriores não marcadas como pagas
              {overdueUnpaidCompetences.length > 0 ? ` (${overdueUnpaidCompetences.map((c) => competenceShort(c)).join(', ')})` : ''}.{' '}
              <Link href="/cartoes" className="font-medium underline underline-offset-2">
                Ver em Cartões
              </Link>
            </p>
          ) : null}
          {baseProjection ? (
            <p className="text-sm text-muted-foreground">
              Sem a simulação:{' '}
              {baseProjection.firstNegativeCompetence === null
                ? 'o saldo não fica negativo na janela.'
                : `o saldo fica negativo em ${competenceLong(baseProjection.firstNegativeCompetence)}.`}
            </p>
          ) : null}
        </div>
      </div>

      {divergence ? (
      <details className="border-t border-border pt-2 text-sm text-muted-foreground">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-foreground sm:min-h-0">
          Por que depende das faturas?
        </summary>
        <div className="mt-1 flex max-w-prose flex-col gap-1">
          <p>
            {verdictDivergenceText(divergence)}. Sem contar <Money value={overdueUnpaidCents} sign="never" /> de faturas anteriores não marcadas como pagas
            {overdueUnpaidCompetences.length > 0 ? ` (${overdueUnpaidCompetences.map((c) => competenceShort(c)).join(', ')})` : ''},
            o saldo não fica negativo nos próximos {projection.months.length} meses com os compromissos cadastrados.
          </p>
          <p>
            <Link href="/cartoes" className="font-medium text-foreground underline underline-offset-2">
              {DIVERGENCE_LINK_LABEL}
            </Link>
          </p>
        </div>
      </details>
      ) : null}
      <details className="border-t border-border pt-2 text-sm text-muted-foreground">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-foreground sm:min-h-0">
          Esta projeção é otimista por construção.
        </summary>
        <p className="mt-1 max-w-prose">
          Ela só enxerga o que já está cadastrado: receitas, despesas fixas, parcelas e faturas.
          Gastos variáveis dos meses futuros — mercado, lazer, combustível — não entram. Então
          &ldquo;não fica negativo&rdquo; quer dizer &ldquo;não fica negativo com os compromissos
          conhecidos&rdquo;, e o saldo real tende a ficar abaixo da curva.
        </p>
      </details>
    </section>
  );
}
