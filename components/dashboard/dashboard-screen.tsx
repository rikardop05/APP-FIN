import Link from 'next/link';
import type { Competence } from '@/lib/date';
import type { BasisPoints, Cents } from '@/lib/money';
import { PageHeader } from '@/components/ui-kit';

import { CommittedCard, type CommittedMonth } from './committed-card';
import { Headline } from './headline';
import { IncomeExpenseChart } from './income-expense-chart';
import type { IncomeExpenseMonth } from './income-expense-series';
import { MonthSummary } from './month-summary';
import { PassiveIncomeCard } from './passive-income/passive-income-card';
import type { PassiveIncomeState } from './passive-income/passive-income';
import {
  PendenciasList,
  type DivergentStatementItem,
  type MissingStatementListItem,
  type OverBudgetListItem,
  type OverdueRecurringListItem,
  type UncategorizedItem,
} from './pendencias-list';
import { monthName, pendingSummary } from './presentation';
import { ProjectedBalance, type ProjectedState } from './projected-balance';
import { RequiredIncomeCard } from './required-income-card';
import type { RequiredIncome } from './required-income';
import { SpendingByCategory } from './spending-by-category';
import { SpendingByMember, type SpendingByMemberItem } from './spending-by-member';

type DashboardScreenProps = {
  competence: Competence;
  kpis: {
    incomeCents: Cents;
    expenseCents: Cents;
    /** Só o LANÇADO; o planejado vem em `plannedContributionCents`. */
    contributionsCents: Cents;
    plannedContributionCents: Cents | null;
    surplusCents: Cents;
    savingsRateBp: BasisPoints | null;
    essentialShareBp: BasisPoints | null;
  };
  spending: {
    categoryId: string;
    name: string;
    nature: 'essential' | 'non_essential' | 'investment' | 'income';
    spentCents: Cents;
    average3mCents: Cents;
    variationBp: BasisPoints | null;
  }[];
  /** "Quem gastou" (`spendingByMember`); `null` quando o mês não tem despesa com responsável. */
  byMember: { items: SpendingByMemberItem[]; totalCents: Cents } | null;
  commitment: {
    totalCents: Cents;
    lastCommittedCompetence: Competence | null;
    windowEnd: Competence;
    /** `futureCommitment().breakdown`: as três linhas fecham exatamente com `totalCents`. */
    breakdown: {
      overdueUnpaidCents: Cents;
      currentStatementCents: Cents;
      laterInstallmentsCents: Cents;
      laterPurchasesCents: Cents;
    };
    /** `futureCommitment().overdueCompetences`: os meses das faturas vencidas e não pagas. */
    overdueCompetences: Competence[];
    /** Pago e pendente das faturas do mês corrente (`card-settlement`); null sem fatura gravada no mês. */
    currentSettlement: { paidCents: Cents; pendingCents: Cents } | null;
    /** `futureCommitment().byCompetence`: alimenta os canhotos presos e o "mês que vem". */
    byCompetence: CommittedMonth[];
  };
  /**
   * Os campos abaixo são OBRIGATÓRIOS de propósito: um componente opcional que a página esquece de
   * passar compila e some da tela. "Não deu para carregar" é um valor explícito, nunca omissão.
   */
  incomeExpense: IncomeExpenseMonth[];
  /** Renda mínima do próximo mês pelo gasto médio e pelo gasto do mês anterior (`requiredIncome`). */
  requiredIncome: RequiredIncome;
  /** A MESMA projeção de `/fluxo` (`loadProjectedCashflow`). */
  projected: ProjectedState;
  /** Renda passiva (T-306). `none` = sem plano; `unavailable` = o planejador falhou. */
  passiveIncome: PassiveIncomeState;
  pendencias: {
    uncategorizedCount: number;
    uncategorizedItems: UncategorizedItem[];
    /** Faturas já fechadas e não importadas: a do mês e buracos do mês anterior (`listMissingStatements`). */
    missingStatements: MissingStatementListItem[];
    divergentStatements: DivergentStatementItem[];
    /** `null` = a consulta de orçamento falhou; a lista diz isso em vez de omitir a seção. */
    overBudget: OverBudgetListItem[] | null;
    overdueRecurring: { count: number; items: OverdueRecurringListItem[] };
  };
};

/**
 * Painel (onda 2, Carnê de Prestações). Esta tela NÃO calcula nada: todo número vem dos motores
 * (`monthlyKpis`, `spendingByCategory`, `spendingByMember`, `futureCommitment`, `divergentStatements`,
 * projeção do fluxo).
 *
 * Ordem (Lote 3): para onde foi o dinheiro vem logo depois do veredito.
 * 1. Sobra, veredito e pendências (Headline).
 * 2. Gastos por categoria.
 * 3. Comprometido nos cartões e saldo projetado (futuro).
 * 4. Resumo do mês, renda necessária para o próximo mês, receita × despesa e "Quem gastou" (só com despesa
 *    de responsável).
 * 5. Renda passiva (20 anos) atrás de "ver mais" e a lista de pendências por último.
 */
export function DashboardScreen({
  competence,
  kpis,
  spending,
  byMember,
  commitment,
  incomeExpense,
  requiredIncome,
  projected,
  passiveIncome,
  pendencias,
}: DashboardScreenProps) {
  const pending = pendingSummary({
    uncategorizedCount: pendencias.uncategorizedCount,
    divergentCount: pendencias.divergentStatements.length,
    overBudgetCount: pendencias.overBudget?.length ?? 0,
    overdueRecurringCount: pendencias.overdueRecurring.count,
    missingStatementCount: pendencias.missingStatements.length,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Painel"
        description={`Como estamos em ${monthName(competence)} e para onde vamos.`}
        actions={
          <Link
            href="/importar"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 sm:min-h-10"
          >
            Importar fatura
          </Link>
        }
      />

      <Headline
        competence={competence}
        incomeCents={kpis.incomeCents}
        expenseCents={kpis.expenseCents}
        surplusCents={kpis.surplusCents}
        contributionsCents={kpis.contributionsCents}
        plannedContributionCents={kpis.plannedContributionCents}
        projected={projected}
        pending={pending}
        overdueUnpaidCents={-commitment.breakdown.overdueUnpaidCents as Cents}
        overdueCompetences={commitment.overdueCompetences}
        pendingUnavailable={pendencias.overBudget === null}
      />

      <SpendingByCategory items={spending} competence={competence} />

      <CommittedCard
        competence={competence}
        windowEnd={commitment.windowEnd}
        totalCents={commitment.totalCents}
        lastCommittedCompetence={commitment.lastCommittedCompetence}
        breakdown={commitment.breakdown}
        overdueCompetences={commitment.overdueCompetences}
        currentSettlement={commitment.currentSettlement}
        byCompetence={commitment.byCompetence}
      />

      <ProjectedBalance state={projected} />

      <MonthSummary
        competence={competence}
        incomeCents={kpis.incomeCents}
        expenseCents={kpis.expenseCents}
        savingsRateBp={kpis.savingsRateBp}
        essentialShareBp={kpis.essentialShareBp}
      />

      <RequiredIncomeCard required={requiredIncome} />

      <div className={byMember ? 'grid grid-cols-1 gap-6 lg:grid-cols-2' : 'flex flex-col gap-6'}>
        <IncomeExpenseChart months={incomeExpense} currentCompetence={competence} />
        {byMember ? <SpendingByMember items={byMember.items} totalCents={byMember.totalCents} /> : null}
      </div>

      <details>
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-border/70 bg-card shadow-card px-4 py-3 text-sm font-medium text-foreground sm:px-5">
          Renda passiva em 20 anos
        </summary>
        <div className="mt-3">
          <PassiveIncomeCard state={passiveIncome} />
        </div>
      </details>

      <PendenciasList
        uncategorizedCount={pendencias.uncategorizedCount}
        uncategorizedItems={pendencias.uncategorizedItems}
        missingStatements={pendencias.missingStatements}
        divergentStatements={pendencias.divergentStatements}
        overBudget={pendencias.overBudget}
        overdueRecurring={pendencias.overdueRecurring}
      />
    </div>
  );
}
