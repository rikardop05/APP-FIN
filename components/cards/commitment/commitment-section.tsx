'use client';

import { BarChart3, CreditCard } from 'lucide-react';
import { toCompetence, type Competence } from '@/lib/date';
import { futureCommitment, type CommitmentInput } from '@/lib/finance/commitment';
import { cents, formatBRL, type Cents } from '@/lib/money';
import { competenceMonth, competenceShort } from '@/components/cashflow/labels';
import { BAR_X_CLASS, BAR_Y_CLASS, barScaleStyle } from '@/components/dashboard/bar-scale';
import { Badge, EmptyState, Money } from '@/components/ui-kit';
import { formatBasisPoints } from '@/components/ui-kit/format-bp';
import type { CardList } from '../schemas';

type CommitmentSectionProps = {
  /**
   * De `/api/cards` (cliente), NÃO da mesma foto do servidor das `transactions`: os
   * dois são lidos em momentos diferentes. Corrida aceita (achado A2 do Corvo): se
   * um cartão for desativado em outra aba, `usageBp`/limite podem divergir por um
   * instante; o total não, pois o motor agrega por `creditCardId` das transações.
   * Salvar/desativar nesta tela chama `router.refresh()` e realinha os dois.
   */
  cards: CardList['cards'];
  /** Já recortadas no servidor por `listCommitmentTransactions` (o recorte do painel). */
  transactions: CommitmentInput['transactions'];
  /** `household_settings.commitment_months`, lido no servidor (SPEC §5.8: nunca um número fixo na tela). */
  months: number;
  today: string;
};

function competenceLabel(competence: Competence): string {
  return competenceShort(competence);
}

function magnitude(value: Cents): number {
  return Math.abs(value);
}

function CommitmentChart({
  entries,
  maxMagnitude,
  summary,
}: {
  entries: ReturnType<typeof futureCommitment>['byCompetence'];
  maxMagnitude: number;
  /** Uma narrativa só para o leitor de tela (as barras, uma a uma, virariam ruído). */
  summary: string;
}) {
  return (
    <div className="overflow-x-auto pb-2" role="img" aria-label={summary}>
      <div className="flex min-w-[840px] items-end gap-2 px-1 pt-4 sm:min-w-0 sm:gap-3" aria-hidden="true">
        {entries.map((entry) => {
          const isDebt = entry.totalCents < 0;
          const height = isDebt && maxMagnitude > 0
            ? Math.max(8, (magnitude(entry.totalCents) / maxMagnitude) * 100)
            : 0;

          return (
            <div key={entry.competence} className="flex min-w-7 flex-1 flex-col items-center gap-2">
              <div className="flex h-36 w-full items-end justify-center bg-secondary/50 px-1" title={isDebt ? undefined : 'Sem comprometimento devedor'}>
                {isDebt ? (
                  <div
                    className={`${BAR_Y_CLASS} bg-primary`}
                    style={barScaleStyle(height, 'y')}
                  />
                ) : null}
              </div>
              <span className="text-xs num text-muted-foreground [writing-mode:vertical-rl] sm:[writing-mode:horizontal-tb]">
                {competenceMonth(entry.competence)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CommitmentTable({
  entries,
}: {
  entries: ReturnType<typeof futureCommitment>['byCompetence'];
}) {
  // Só do primeiro ao último mês com valor: os zeros das pontas não informam. A linha de
  // fecho diz onde o comprometimento acaba (ou some, se a janela inteira for zero).
  let first = -1;
  let last = -1;
  for (let index = 0; index < entries.length; index += 1) {
    if (entries[index]?.totalCents !== 0) {
      if (first === -1) first = index;
      last = index;
    }
  }
  const valued = first === -1 || last === -1 ? [] : entries.slice(first, last + 1);
  const trailing = last !== -1 && last < entries.length - 1 ? entries[last]?.competence : null;
  if (valued.length === 0) {
    return <p className="text-sm text-muted-foreground">Nada comprometido na janela.</p>;
  }
  const firstValued = valued[0]?.competence;
  return (
    <>
      {first > 0 && firstValued ? (
        <p className="mb-2 text-xs text-muted-foreground">Nada comprometido antes de {competenceLabel(firstValued)}.</p>
      ) : null}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[480px] text-left text-sm">
          <caption className="sr-only">Comprometimento futuro por competência</caption>
          <thead className="border-b border-border text-xs tracking-normal text-muted-foreground">
            <tr>
              <th className="px-3 py-3 font-medium">Competência</th>
              <th className="px-3 py-3 text-right font-medium">Comprometimento</th>
              <th className="px-3 py-3 text-right font-medium">Situação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {valued.map((entry) => (
              <tr key={entry.competence} className={entry.totalCents < 0 ? undefined : 'text-muted-foreground'}>
                <th className="whitespace-nowrap px-3 py-3 font-medium">
                  {competenceLabel(entry.competence)}
                </th>
                <td className="px-3 py-3 text-right font-medium"><Money value={entry.totalCents} sign={entry.totalCents < 0 ? 'never' : 'auto'} /></td>
                <td className="px-3 py-3 text-right">
                  {entry.totalCents < 0 ? <Badge variant="neutral">Devedor</Badge> : <span>Sem comprometimento</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2 sm:hidden">
        {valued.map((entry) => (
          <article key={entry.competence} className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 px-3 py-3">
            <div className="min-w-0">
              <h4 className="font-medium">{competenceLabel(entry.competence)}</h4>
              <p className="text-xs text-muted-foreground">
                {entry.totalCents < 0 ? 'Comprometimento devedor' : 'Sem comprometimento'}
              </p>
            </div>
            <Money value={entry.totalCents} sign={entry.totalCents < 0 ? 'never' : 'auto'} className="shrink-0 font-medium" />
          </article>
        ))}
      </div>
      {trailing ? (
        <p className="mt-2 text-xs text-muted-foreground">Depois de {competenceLabel(trailing)}, nada comprometido.</p>
      ) : null}
    </>
  );
}

function LimitUsage({
  cards,
  usage,
  months,
}: {
  cards: CardList['cards'];
  usage: ReturnType<typeof futureCommitment>['limitUsage'];
  months: number;
}) {
  const cardsById = new Map(cards.map((card) => [card.id, card]));

  return (
    <section aria-labelledby="commitment-limit-heading" className="flex flex-col gap-3">
      <div>
        <h3 id="commitment-limit-heading" className="text-base font-semibold tracking-tight">Uso de limite por cartão</h3>
        <p className="text-sm text-muted-foreground">Quanto do limite está comprometido na janela de {months} meses.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {usage.map((item) => {
          const card = cardsById.get(item.cardId);
          const usageBp = item.usageBp;
          const limitCents = card?.creditLimitCents;
          const hasLimit = usageBp !== null && limitCents !== null && limitCents !== undefined;
          const width = hasLimit ? Math.min(100, Math.max(0, usageBp / 100)) : 0;

          return (
            <article key={item.cardId} className=" rounded-2xl border border-border/70 bg-card shadow-card p-4">
              <div className="flex items-start gap-3">
                <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h4 className="truncate font-medium">{card?.name ?? 'Cartão não identificado'}</h4>
                  {hasLimit ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      <Money value={item.usedCents} sign="never" /> de <Money value={limitCents} sign="never" />
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Limite não informado</p>
                  )}
                </div>
                {hasLimit ? <Badge variant="neutral">{formatBasisPoints(usageBp)}</Badge> : null}
              </div>
              {hasLimit ? (
                <div className="mt-4">
                  <div className="h-2 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`Uso de limite: ${formatBasisPoints(usageBp)}`}>
                    <div className={`${BAR_X_CLASS} bg-primary`} style={barScaleStyle(width, 'x')} />
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/**
 * A narrativa do gráfico em UMA frase (só apresentação de números do motor): janela,
 * quantos meses devedores, o maior e quando termina. A tabela abaixo tem os valores exatos.
 */
function commitmentChartSummary(
  entries: ReturnType<typeof futureCommitment>['byCompetence'],
  lastCommittedCompetence: ReturnType<typeof futureCommitment>['lastCommittedCompetence'],
): string {
  if (entries.length === 0) return 'Comprometimento futuro: sem meses na janela.';
  const first = entries[0]?.competence;
  const last = entries[entries.length - 1]?.competence;
  const debtors = entries.filter((entry) => entry.totalCents < 0);
  const range = first && last ? `De ${competenceShort(first)} a ${competenceShort(last)}` : 'Na janela';
  if (debtors.length === 0) return `${range}: nenhum mês devedor.`;
  const peak = debtors.reduce((a, b) => (magnitude(b.totalCents) > magnitude(a.totalCents) ? b : a));
  const monthWord = debtors.length === 1 ? '1 mês devedor' : `${String(debtors.length)} meses devedores`;
  const peakText = `maior em ${competenceShort(peak.competence)} (${formatBRL(cents(-peak.totalCents))})`;
  const endText =
    lastCommittedCompetence !== null ? `; termina de pagar em ${competenceShort(lastCommittedCompetence)}` : '';
  return `${range}: ${monthWord}, ${peakText}${endText}.`;
}

export function CommitmentSection({ cards, transactions, months, today }: CommitmentSectionProps) {
  const fromCompetence = toCompetence(today);
  const result = futureCommitment({
    fromCompetence,
    months,
    cards: cards.map((card) => ({
      id: card.id,
      name: card.name,
      creditLimitCents: card.creditLimitCents,
    })),
    transactions,
  });
  const maxMagnitude = result.byCompetence.reduce(
    (maximum, entry) => Math.max(maximum, magnitude(entry.totalCents)),
    0,
  );
  const lastCommittedCompetence = result.lastCommittedCompetence;
  const chartSummary = commitmentChartSummary(result.byCompetence, lastCommittedCompetence);

  return (
    <section aria-labelledby="commitment-heading" className="flex flex-col gap-5">
      <div>
        <h2 id="commitment-heading" className="text-lg font-semibold tracking-tight">Comprometimento futuro</h2>
        <p className="text-sm text-muted-foreground">Parcelas já contratadas nos próximos {months} meses.</p>
      </div>

      {lastCommittedCompetence !== null ? (
        <div className="rounded-2xl border border-primary/30 bg-card p-4 shadow-card">
          <p className="text-sm text-muted-foreground">
            {lastCommittedCompetence === result.byCompetence.at(-1)?.competence
              ? 'Comprometimento até'
              : 'Você termina de pagar em'}
          </p>
          <p className="mt-1 text-lg font-semibold">{competenceLabel(lastCommittedCompetence)}</p>
          {lastCommittedCompetence === result.byCompetence.at(-1)?.competence ? (
            <p className="mt-1 text-xs text-muted-foreground">Pode haver parcelas depois desta janela.</p>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={BarChart3}
          title="Nenhum comprometimento futuro"
          description={`Não há mês devedor na janela de ${String(months)} meses. Estornos isolados não contam como comprometimento.`}
          action={{ label: 'Ver lançamentos', href: '/lancamentos' }}
        />
      )}

      <div className="rounded-2xl border border-border/70 bg-card shadow-card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Visão mensal</h3>
            <p className="text-sm text-muted-foreground">Barras mostram apenas meses devedores.</p>
          </div>
          <Badge variant="neutral">{months} meses</Badge>
        </div>
        <CommitmentChart entries={result.byCompetence} maxMagnitude={maxMagnitude} summary={chartSummary} />
      </div>

      <div className="rounded-2xl border border-border/70 bg-card shadow-card p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="font-semibold">Tabela por competência</h3>
          <p className="text-sm text-muted-foreground">A saída comprometida é exibida pela sua magnitude. Fatura marcada como paga não entra.</p>
        </div>
        <CommitmentTable entries={result.byCompetence} />
      </div>

      <LimitUsage cards={cards} usage={result.limitUsage} months={months} />
    </section>
  );
}
