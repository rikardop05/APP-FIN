'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { z } from 'zod';
import { formatDateBR } from '@/lib/date';
import { cn } from '@/lib/utils';
import { dataTalao, HelpNote, SeloLegend, ShortcutLegend } from '@/components/ui-kit';
import { formatBRL } from '@/lib/money';
import type { Cents } from '@/lib/money';
import type { RecalculateBody } from '@/app/api/import/recalculate/schema';
import { competenceLong } from '@/components/cashflow/labels';
import {
  Button,
  Canhoto,
  Carimbo,
  Checkbox,
  DateField,
  Faixa,
  Input,
  Money,
  Parcela,
  Placar,
  Select,
} from '@/components/ui-kit';
import { CompetenceWarningBanner } from './competence-warning-banner';
import { BatchCover } from './batch-cover';
import { RowCategoryPicker } from './row-category-picker';
import { StillHeldColumn } from './still-held-column';
import { esperarDestacar } from './destacar';
import { defaultInclude, includedByDefaultCount } from './preview-state';
import {
  announcementFor,
  applyBulk,
  confirmWithDifferenceLabel,
  mayBeMissing,
  confirmBlockReason,
  firstInvalidIndex,
  FLAG_SELO,
  type AnnounceState,
  flaggedIndexes,
  placarFigures,
  amountTextFor,
  focusTargetAfterRemoval,
  bulkAppliedMessage,
  parseAmountText,
  rowAmountSign,
  rowFieldLabel,
  rowFlags,
  stepFlagged,
} from './review-model';
import {
  apiErrorSchema,
  recalculateResponseSchema,
  type CategoryNode,
  type MemberItem,
  type SourceKind,
  type StillHeld,
  type UploadResponse,
} from './schemas';

type ConfirmedRow = RecalculateBody['rows'][number];
type ImportPreviewRow = UploadResponse['preview']['rows'][number];

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    try {
      formatDateBR(value);
      return true;
    } catch {
      return false;
    }
  });

type DraftRow = ImportPreviewRow & {
  include: boolean;
  forceDuplicate: boolean;
  occurredOnText: string;
  amountText: string;
  installmentEnabled: boolean;
  installmentCurrentText: string;
  installmentTotalText: string;
  lowConfidence: boolean;
};

type CategoryOption = {
  id: string;
  label: string;
};

type Calculation = {
  totalCents: Cents;
  /**
   * Quantas linhas vão ser gravadas neste commit. Calculado pelo motor depois do
   * dedupe e do filtro de `include` — a tela exibe, não calcula. Atualiza a
   * cada edit; começa com a contagem inicial coerente com `initialDrafts`.
   *
   * Inclui TANTO as linhas confirmadas (que o usuário marcou) quanto as
   * parcelas FUTURAS projetadas pelo motor a partir dos planos de
   * parcelamento. O rodapé separa as duas contagens para não deixar a
   * leitura "X linhas somando o total" parecer válida — o `totalCents`
   * cobre só as confirmadas (ver docstring de `finalizeImport`).
   */
  includedRowsCount: number;
  /** Parcelas futuras geradas pelo motor a partir de planos. */
  plannedRowsCount: number;
  competenceByIndex: Map<number, string | null>;
  /** Coluna "Ainda presos": as parcelas que o lote projeta, por competência. */
  stillHeld: StillHeld;
};

type ImportConfirmationProps = {
  preview: UploadResponse;
  sourceKind: SourceKind;
  sourceId: string;
  /** Nome da origem (do cartão, quando é cartão): entra na capa e na frase do aviso de cadastro. */
  sourceName: string;
  members: MemberItem[];
  categories: CategoryNode[];
  /**
   * Competência da fatura (o "Competência padrão" da tela). Obrigatória no
   * commit quando a origem é cartão — é a fonte da verdade para o `period` da
   * fatura em `lib/db/queries/import.ts`. A tela de cima (ImportScreen) já a
   * tem em mãos; passamos adiante em vez de inferir.
   */
  defaultCompetence: string;
  onBack: () => void;
  onCommitted: (batchId: string, reconciled: { plannedReconciled: number; installmentsReconciled: number }) => void;
};

const commitResponseSchema = z.object({
  batchId: z.string().uuid(),
  plannedReconciled: z.number().int().nonnegative().default(0),
  /** Parcelas previstas de planos existentes cumpridas pela parcela real deste lote. */
  installmentsReconciled: z.number().int().nonnegative().default(0),
});

const KEEP = '__keep';
const NONE = '__none';

function flattenCategories(
  nodes: CategoryNode[],
  level = 0,
): CategoryOption[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: `${'— '.repeat(level)}${node.name}` },
    ...flattenCategories(node.children, level + 1),
  ]);
}

function initialDrafts(rows: ImportPreviewRow[], sourceKind: SourceKind): DraftRow[] {
  return rows.map((row) => ({
    ...row,
    // Linha de pagamento da fatura anterior entra DESMARCADA por padrão
    // (RF-CC-04): pertence ao extrato da CONTA bancária, não ao cartão.
    // Importá-la aqui contaria duas vezes quando o extrato da conta entrar.
    // O usuário só marca se quiser registrar manualmente uma exceção.
    include: defaultInclude(row.state),
    forceDuplicate: false,
    occurredOnText: row.occurredOn ?? '',
    amountText: row.amountCents === null ? '' : amountTextFor(sourceKind, row.amountCents),
    installmentEnabled: row.installment !== null,
    installmentCurrentText: row.installment === null ? '' : String(row.installment.current),
    installmentTotalText: row.installment === null ? '' : String(row.installment.total),
    lowConfidence:
      row.occurredOn === null ||
      row.amountCents === null ||
      row.rawDescription.trim() === '',
  }));
}

function parseInstallment(draft: DraftRow): { current: number; total: number } | null | undefined {
  if (!draft.installmentEnabled) return null;
  if (!/^\d+$/.test(draft.installmentCurrentText) || !/^\d+$/.test(draft.installmentTotalText)) {
    return undefined;
  }
  const current = Number(draft.installmentCurrentText);
  const total = Number(draft.installmentTotalText);
  if (current < 1 || total < 1 || current > total || current > 99 || total > 99) {
    return undefined;
  }
  return { current, total };
}

function toConfirmedRow(draft: DraftRow, sourceKind: SourceKind): ConfirmedRow | null {
  if (!draft.include) {
    const occurredOn = isoDateSchema.safeParse(draft.occurredOnText);
    const amountCents = parseAmountText(sourceKind, draft.amountText, draft.amountCents);
    const installment = parseInstallment(draft);
    if (!occurredOn.success || amountCents === null || installment === undefined) return null;
    return {
      index: draft.index,
      include: false,
      occurredOn: occurredOn.data,
      description: draft.description.trim(),
      rawDescription: draft.rawDescription,
      amountCents,
      categoryId: draft.suggestedCategoryId,
      memberId: draft.suggestedMemberId,
      installment,
      forceDuplicate: false,
    };
  }

  const occurredOn = isoDateSchema.safeParse(draft.occurredOnText);
  const amountCents = parseAmountText(sourceKind, draft.amountText, draft.amountCents);
  const installment = parseInstallment(draft);
  if (
    !occurredOn.success ||
    amountCents === null ||
    installment === undefined ||
    draft.description.trim() === ''
  ) {
    return null;
  }
  return {
    index: draft.index,
    include: true,
    occurredOn: occurredOn.data,
    description: draft.description.trim(),
    rawDescription: draft.rawDescription,
    amountCents,
    categoryId: draft.suggestedCategoryId,
    memberId: draft.suggestedMemberId,
    installment,
    forceDuplicate: draft.forceDuplicate,
  };
}

/**
 * Texto do rodapé que separa "linhas que o usuário marcou" de "parcelas futuras
 * projetadas". Os dois números lado a lado, com `totalCents` do motor cobrindo
 * só as marcadas, levavam à leitura falsa "X lançamentos somando o total".
 * Quebrar em duas frases fecha a ambiguidade — sem mexer no cálculo, só no
 * jeito de apresentar.
 */
function countLabel(includedRowsCount: number, plannedRowsCount: number): string {
  const marked = includedRowsCount - plannedRowsCount;
  const markedPart =
    marked === 1 ? '1 linha marcada' : `${marked} linhas marcadas`;
  if (plannedRowsCount === 0) {
    return `${markedPart} serão gravadas`;
  }
  const futurePart =
    plannedRowsCount === 1
      ? '1 parcela futura gerada'
      : `${plannedRowsCount} parcelas futuras geradas`;
  return `${markedPart} + ${futurePart} (${includedRowsCount} no total)`;
}

/** Data do talão (04 out), ou travessão se a data da linha ainda não é válida. Parcela n/N usa `Parcela`. */
function stubDate(text: string): string {
  const parsed = isoDateSchema.safeParse(text);
  return parsed.success ? dataTalao(parsed.data) : '—';
}

const NOTE: Partial<Record<ImportPreviewRow['state'], string>> = {
  duplicate: 'Já existe no sistema; chega desmarcada.',
  credit_card_payment: 'Pagamento da fatura anterior: pertence ao extrato da conta.',
  informational: 'Valor R$ 0,00: nem despesa nem receita.',
};

const EXISTING_PLAN_NOTE =
  'Parcela já prevista no plano: incluir concilia com ela; deixar de fora mantém a parcela no total da fatura.';

export function ImportConfirmation({
  preview,
  sourceKind,
  sourceId,
  sourceName,
  members,
  categories,
  defaultCompetence,
  onBack,
  onCommitted,
}: ImportConfirmationProps) {
  // Ciclo VIGENTE do cartão: começa no do upload e passa a ser o que o servidor
  // devolveu se o usuário corrigir o cadastro pelo aviso. Alimenta a comparação do
  // aviso E o `recalculate` (que recebe o ciclo do cliente): o commit lê o ciclo do
  // banco, então a prévia tem de usar o mesmo.
  const [cardCycle, setCardCycle] = useState(preview.cardCycle);
  const [drafts, setDrafts] = useState<DraftRow[]>(() => initialDrafts(preview.preview.rows, sourceKind));
  const [busy, setBusy] = useState(false);
  const [settling, setSettling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recalculating, setRecalculating] = useState(false);
  // Linhas com o editor aberto. Começam abertas as de baixa confiança; as incompletas abrem sozinhas.
  const [opened, setOpened] = useState<Set<number>>(
    () =>
      new Set(
        initialDrafts(preview.preview.rows, sourceKind)
          .filter((row) => row.lowConfidence)
          .map((row) => row.index),
      ),
  );
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  // P1b: com o placar divergindo, "Mostrar o que pode faltar" filtra as linhas que podem explicar a diferença.
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [bulkCategory, setBulkCategory] = useState(KEEP);
  const [bulkMember, setBulkMember] = useState(KEEP);
  const categoryOptions = useMemo(() => flattenCategories(categories), [categories]);
  const categoryName = useMemo(
    () => new Map(categoryOptions.map((option) => [option.id, option.label.replace(/^(— )+/, '')] as const)),
    [categoryOptions],
  );
  const memberName = useMemo(() => new Map(members.map((member) => [member.id, member.name] as const)), [members]);
  const [calculation, setCalculation] = useState<Calculation>(() => ({
    totalCents: preview.preview.summary.totalCents,
    // Inicial coerente com `initialDrafts`: a MESMA regra (`defaultInclude`): duplicada, pagamento
    // de fatura e linha informativa chegam desmarcadas; tudo o mais entra incluído.
    includedRowsCount: includedByDefaultCount(preview.preview.rows),
    // Sem parcelamento detectado no preview inicial, futuras = 0. Atualiza
    // no recalculate.
    plannedRowsCount: 0,
    competenceByIndex: new Map(
      preview.preview.rows.map((row) => [row.index, row.competence] as const),
    ),
    stillHeld: { months: [], totalCents: 0 as Cents, count: 0 },
  }));

  const invalidIncluded = useMemo(
    () => drafts.filter((draft) => draft.include && toConfirmedRow(draft, sourceKind) === null),
    [drafts, sourceKind],
  );
  const invalidSet = useMemo(() => new Set(invalidIncluded.map((draft) => draft.index)), [invalidIncluded]);

  const flagInputs = useMemo(
    () =>
      drafts.map((draft) => ({
        ...draft,
        invalid: invalidSet.has(draft.index),
        // Despesa sem categoria não entra em nenhuma barra do orçamento: é exatamente o que o
        // lote pede atenção (critique P2). Só a linha INCLUÍDA conta; desmarcada não entra no lote.
        missingCategory: draft.include && draft.suggestedCategoryId === null,
      })),
    [drafts, invalidSet],
  );
  const flagged = useMemo(() => flaggedIndexes(flagInputs), [flagInputs]);
  // Linhas incluídas sem categoria: além de sinalizadas, pré-selecionam o editor em lote.
  const uncategorized = useMemo(
    () =>
      drafts
        .filter((draft) => draft.include && draft.suggestedCategoryId === null)
        .map((draft) => draft.index),
    [drafts],
  );
  const missingCandidates = drafts.filter((draft) => mayBeMissing(draft));
  const visibleDrafts = onlyMissing
    ? missingCandidates
    : onlyFlagged
      ? drafts.filter((draft) => flagged.includes(draft.index))
      : drafts;
  const includedCount = drafts.filter((draft) => draft.include).length;

  const figures = placarFigures({
    reportedTotalCents: preview.preview.reportedTotalCents,
    totalCents: calculation.totalCents,
  });
  const blockReason = confirmBlockReason({
    busy,
    recalculating,
    invalidCount: invalidIncluded.length,
    includedCount,
  });

  useEffect(() => {
    const confirmedRows = drafts
      .map((draft) => toConfirmedRow(draft, sourceKind))
      .filter((row): row is ConfirmedRow => row !== null);
    const controller = new AbortController();
    setRecalculating(true);
    void fetch('/api/import/recalculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceKind,
        sourceId,
        cardCycle,
        rows: confirmedRows,
        // `statementCompetence` é a fonte da verdade para a competência de cada
        // linha quando a origem é cartão (RF-IMP-09). Para conta, vale `null`:
        // não há fatura e o motor não usa esse campo. A chave é OBRIGATÓRIA no
        // `recalculateBodySchema` (valor `null` em conta): ausente dá 400.
        statementCompetence: sourceKind === 'credit_card' ? defaultCompetence : null,
      }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const parsedError = apiErrorSchema.safeParse(body);
          throw new Error(
            parsedError.success
              ? parsedError.data.error
              : 'Não foi possível recalcular a confirmação.',
          );
        }
        return recalculateResponseSchema.parse(body);
      })
      .then((result) => {
        setCalculation({
          totalCents: result.totalCents,
          includedRowsCount: result.includedRowsCount,
          plannedRowsCount: result.plannedRowsCount,
          competenceByIndex: new Map(
            result.competenceByIndex.map((item) => [item.index, item.competence] as const),
          ),
          stillHeld: result.stillHeld,
        });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === 'AbortError') return;
        setError(
          cause instanceof Error
            ? cause.message
            : 'Não foi possível recalcular a confirmação.',
        );
      })
      .finally(() => setRecalculating(false));

    return () => controller.abort();
  }, [drafts, cardCycle, sourceId, sourceKind, defaultCompetence]);

  // Linha cuja categoria foi trocada pelo seletor da linha: se o filtro a esconder em
  // seguida, o foco vai para a vizinha (ou para o filtro), nunca para o body.
  const focusAfterChange = useRef<{ from: number; neighbor: number | null } | null>(null);

  function updateDraft(index: number, update: Partial<DraftRow>) {
    setDrafts((current) =>
      current.map((draft) => (draft.index === index ? { ...draft, ...update } : draft)),
    );
    setError(null);
  }

  /** Abre a linha, rola até ela e põe o foco no botão que a abre. */
  const goToRow = useCallback((index: number) => {
    setOpened((current) => new Set(current).add(index));
    window.setTimeout(() => {
      const target = document.getElementById(`linha-${index}-abrir`);
      target?.focus();
      target?.scrollIntoView({ block: 'center' });
    }, 0);
  }, []);

  // J e K: próxima e anterior linha sinalizada. Fora de campo de texto, sem modificadores.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'j' && key !== 'k') return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
      ) {
        return;
      }
      const focusedIndex =
        target instanceof HTMLElement && /^linha-(\d+)-abrir$/.test(target.id)
          ? Number(target.id.split('-')[1])
          : null;
      const next = stepFlagged(flagged, focusedIndex, key === 'j' ? 1 : -1);
      if (next === null) return;
      event.preventDefault();
      goToRow(next);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [flagged, goToRow]);

  function toggleOpened(index: number) {
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function toggleSelected(index: number, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(index);
      else next.delete(index);
      return next;
    });
  }

  const allVisibleSelected =
    visibleDrafts.length > 0 && visibleDrafts.every((draft) => selected.has(draft.index));

  function applyToSelected() {
    // Nada selecionado: nao anuncia nem zera os selects de lote.
    if (selected.size === 0) return;
    const change: { categoryId?: string | null; memberId?: string | null } = {};
    if (bulkCategory !== KEEP) change.categoryId = bulkCategory === NONE ? null : bulkCategory;
    if (bulkMember !== KEEP) change.memberId = bulkMember === NONE ? null : bulkMember;
    setDrafts((current) => applyBulk(current, selected, change));
    // A selecao some depois de aplicar: nao fica linha esquecida marcada para a
    // proxima edicao em lote. O anuncio diz o que mudou, ja que a selecao nao esta mais la.
    const message = bulkAppliedMessage(selected.size, {
      category: change.categoryId !== undefined,
      member: change.memberId !== undefined,
    });
    setAnnouncement((previous) => (previous === message ? `${message} ` : message));
    setSelected(new Set());
    setBulkCategory(KEEP);
    setBulkMember(KEEP);
    setError(null);
  }

  async function commit() {
    if (invalidIncluded.length > 0) {
      setError('Complete ou exclua as linhas destacadas antes de confirmar.');
      return;
    }
    const confirmedRows = drafts
      .map((draft) => toConfirmedRow(draft, sourceKind))
      .filter((row): row is ConfirmedRow => row !== null);
    if (confirmedRows.every((row) => !row.include)) {
      setError('Inclua pelo menos uma linha para confirmar a importação.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: preview.fileName,
          fileHash: preview.fileHash,
          bankKey: preview.bankKey,
          format: preview.format,
          sourceKind,
          sourceId,
          confirmedRows,
          // Total IMPRESSO no documento, lido pelo parser: vai para
          // `statements.reported_total_cents` (conferência com a soma das linhas).
          reportedTotalCents: preview.preview.reportedTotalCents,
          allowReimport: false,
          defaultCompetence,
        }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const parsedError = apiErrorSchema.safeParse(body);
        throw new Error(
          parsedError.success
            ? parsedError.data.error
            : 'Não foi possível confirmar a importação.',
        );
      }
      const result = commitResponseSchema.parse(body);
      // Assinatura: o picote se abre e os canhotos assentam, uma vez; sem espera se o sistema pede menos movimento.
      setSettling(true);
      await esperarDestacar();
      onCommitted(result.batchId, {
        plannedReconciled: result.plannedReconciled,
        installmentsReconciled: result.installmentsReconciled,
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível confirmar a importação.',
      );
      setSettling(false);
    } finally {
      setBusy(false);
    }
  }

  /** P1b: filtra para as linhas que podem explicar a diferença e leva a vista até a lista. */
  function showWhatMayBeMissing() {
    setOnlyFlagged(false);
    setOnlyMissing(true);
    window.setTimeout(() => document.getElementById('lista-linhas')?.scrollIntoView({ block: 'start' }), 0);
  }

  function handleConfirmClick() {
    if (blockReason !== null) {
      // Desabilitado de verdade para o leitor de tela (aria-disabled), mas clicável: leva à primeira linha inválida.
      const first = firstInvalidIndex(flagInputs);
      if (first !== null) goToRow(first);
      return;
    }
    void commit();
  }

  // Anúncio para leitor de tela: só quando algo relevante muda (placar, linha inválida, lote
  // confirmado). Editar sem mudar de estado não repete nada.
  useEffect(() => {
    const pending = focusAfterChange.current;
    if (pending === null) return;
    focusAfterChange.current = null;
    if (visibleDrafts.some((item) => item.index === pending.from)) return;
    const target =
      pending.neighbor !== null ? document.getElementById(`linha-${pending.neighbor}-abrir`) : null;
    (target ?? document.getElementById('filtro-atencao'))?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reage so a mudanca das linhas
  }, [drafts]);

  const announceKey = JSON.stringify([invalidIncluded.length, figures.tone, settling]);
  const [announcement, setAnnouncement] = useState('');
  const lastAnnounced = useRef<AnnounceState | null>(null);
  useEffect(() => {
    const next: AnnounceState = {
      invalidCount: invalidIncluded.length,
      tone: figures.tone,
      differenceCents: figures.differenceCents,
      committed: settling,
    };
    const message = announcementFor(lastAnnounced.current, next);
    lastAnnounced.current = next;
    if (message !== null) setAnnouncement(message);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave resume exatamente os campos que importam
  }, [announceKey]);

  return (
    <section aria-label="Revisão da fatura" className="flex flex-col gap-4">
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Revise o que vem sinalizado. Nada é gravado até você confirmar.</p>
        <Button variant="outline" size="sm" onClick={onBack} disabled={busy}>
          Voltar para a entrada
        </Button>
      </div>

      {/* Ajuda do mundo (heurística 10): o Placar é o vocabulário do app que ninguém adivinha. */}
      <HelpNote>
        O placar confere o lote no rodapé fixo: soma o que você incluiu e compara com o total impresso
        na fatura. Quando a diferença zera, aparece CONFERE; quando não zera, dá para vê-la e decidir,
        nunca fica travado.
      </HelpNote>

      <BatchCover
        bankKey={preview.bankKey}
        sourceName={sourceName}
        competence={defaultCompetence}
        documentDate={preview.preview.documentDate}
        fileName={preview.fileName}
        rowsRead={preview.preview.summary.rowsRead}
      />

      {error ? (
        <Faixa tone="danger" role="alert">
          <span>{error}</span>
        </Faixa>
      ) : null}

      <CompetenceWarningBanner
        sourceKind={sourceKind}
        sourceId={sourceId}
        sourceName={sourceName}
        cardCycle={cardCycle}
        declaredCompetence={defaultCompetence}
        documentDate={preview.preview.documentDate}
        onCycleChanged={setCardCycle}
      />

      {preview.previousBatches.some((batch) => batch.status === 'committed') ? (
        <Faixa tone="attention" title="Este arquivo já foi importado antes.">
          {preview.previousBatches
            .filter((batch) => batch.status === 'committed')
            .map((batch) => (
              <p key={batch.id} className="text-xs text-muted-foreground">
                Lote de {formatDateBR(batch.createdAt.slice(0, 10))} — arquivo {batch.fileName}.
              </p>
            ))}
          <p className="text-xs text-muted-foreground">
            Confirmar abaixo cria um novo lote — útil se a tentativa anterior foi confirmada errada. Os lançamentos
            existentes não serão sobrescritos.
          </p>
        </Faixa>
      ) : null}

      {preview.preview.summary.rowsDuplicated > 0 ? (
        <Faixa tone="attention">
          <span>
            {preview.preview.summary.rowsDuplicated} linha(s) duplicada(s) foram excluída(s) por padrão. Você pode
            forçar a inclusão em cada linha.
          </span>
        </Faixa>
      ) : null}

      {preview.preview.diagnostics.length > 0 ? (
        <Faixa tone="attention" title="Linhas que precisam de conferência">
          <ul className="list-disc space-y-1 pl-5">
            {preview.preview.diagnostics.map((diagnostic) => (
              <li key={`${diagnostic.line}-${diagnostic.message}`}>
                Linha {diagnostic.line}: {diagnostic.message}
                <span className="block break-words text-xs text-muted-foreground">
                  Texto original: {diagnostic.raw}
                </span>
              </li>
            ))}
          </ul>
        </Faixa>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-2 border-y border-border py-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Checkbox
                label="Selecionar todas"
                checked={allVisibleSelected}
                onChange={(event) =>
                  setSelected(event.target.checked ? new Set(visibleDrafts.map((draft) => draft.index)) : new Set())
                }
              />
              <Checkbox
                id="filtro-atencao"
                label={`Só o que precisa de atenção (${flagged.length})`}
                checked={onlyFlagged}
                onChange={(event) => setOnlyFlagged(event.target.checked)}
              />
              <p className="text-xs text-muted-foreground">
                <span className="[@media(pointer:coarse)]:hidden">Clique</span>
                <span className="hidden [@media(pointer:coarse)]:inline">Toque</span> no canhoto para selecionar linhas e editar em lote.
              </p>
              <p className="text-xs text-muted-foreground [@media(pointer:coarse)]:hidden">
                <kbd className="num rounded-md border border-border/70 bg-secondary px-1.5 py-0.5">J</kbd> /{' '}
                <kbd className="num rounded-md border border-border/70 bg-secondary px-1.5 py-0.5">K</kbd> pulam entre as linhas sinalizadas
              </p>
            </div>
            {selected.size > 0 || uncategorized.length > 0 ? (
              <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Edição em lote">
                <p className="w-full text-sm font-medium text-foreground sm:w-auto sm:pb-2">
                  {selected.size === 1 ? '1 linha selecionada' : `${selected.size} linhas selecionadas`}
                </p>
                {selected.size === 0 && uncategorized.length > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelected(new Set(uncategorized))}
                  >
                    {uncategorized.length === 1
                      ? 'Selecionar a linha sem categoria'
                      : `Selecionar as ${uncategorized.length} linhas sem categoria`}
                  </Button>
                ) : null}
                <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-muted-foreground">
                  Categoria
                  <Select value={bulkCategory} onChange={(event) => setBulkCategory(event.target.value)}>
                    <option value={KEEP}>Manter</option>
                    <option value={NONE}>Sem categoria</option>
                    {categoryOptions.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs text-muted-foreground">
                  Responsável
                  <Select value={bulkMember} onChange={(event) => setBulkMember(event.target.value)}>
                    <option value={KEEP}>Manter</option>
                    <option value={NONE}>Família</option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <Button
                  variant="outline"
                  onClick={applyToSelected}
                  disabled={selected.size === 0 || (bulkCategory === KEEP && bulkMember === KEEP)}
                >
                  Aplicar às selecionadas
                </Button>
                <Button variant="ghost" onClick={() => setSelected(new Set())}>
                  Limpar seleção
                </Button>
              </div>
            ) : null}
          </div>

          {visibleDrafts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-input px-3 py-6 text-center text-sm text-muted-foreground">
              Nenhuma linha precisa de atenção. Desmarque o filtro para ver o lote inteiro.
            </p>
          ) : null}

          <div id="lista-linhas" className="flex flex-col gap-3">
          {onlyMissing ? (
            <Faixa tone="attention" role="status">
              <span>
                {missingCandidates.length === 0
                  ? 'Nenhuma linha excluída, duplicada ou de baixa confiança: a diferença pode estar fora do lote. Confira o total impresso.'
                  : `${missingCandidates.length} ${missingCandidates.length === 1 ? 'linha pode' : 'linhas podem'} explicar a diferença: excluídas, duplicadas ou de baixa confiança.`}{' '}
                <button type="button" className="font-medium underline underline-offset-2" onClick={() => setOnlyMissing(false)}>
                  Mostrar todas
                </button>
              </span>
            </Faixa>
          ) : null}
          <ul className={`flex flex-col gap-1.5 ${settling ? 'destacando' : ''}`}>
            {visibleDrafts.map((draft, position) => {
              const rowNumber = draft.index + 1;
              const label = draft.description;
              const competence = calculation.competenceByIndex.get(draft.index) ?? null;
              const invalid = invalidSet.has(draft.index);
              const flags = rowFlags({
                state: draft.state,
                lowConfidence: draft.lowConfidence,
                invalid,
                missingCategory: draft.include && draft.suggestedCategoryId === null,
              });
              const isOpen = opened.has(draft.index) || invalid;
              const isDuplicate = draft.state === 'duplicate';
              const isPayment = draft.state === 'credit_card_payment';
              const isInformational = draft.state === 'informational';
              const amount = parseAmountText(sourceKind, draft.amountText, draft.amountCents);
              const installment = parseInstallment(draft);
              const note = draft.matchesExistingPlan ? EXISTING_PLAN_NOTE : NOTE[draft.state];
              const editorId = `linha-${draft.index}-editor`;
              return (
                <li key={draft.index} style={{ '--i': position } as CSSProperties}>
                  <Canhoto
                    as="article"
                    ariaLabel={`Linha ${rowNumber}, ${label || 'sem descrição'}`}
                    destaque={invalid ? 'danger' : flags.length > 0 ? 'attention' : undefined}
                    className={draft.include ? undefined : 'opacity-80'}
                    selecionado={selected.has(draft.index)}
                    stub={
                      <button
                        type="button"
                        aria-pressed={selected.has(draft.index)}
                        aria-label={rowFieldLabel('Selecionar', rowNumber, label)}
                        onClick={() => toggleSelected(draft.index, !selected.has(draft.index))}
                        className={cn(
                          'flex h-full min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-1 transition-colors hover:bg-primary/10 hover:ring-1 hover:ring-inset hover:ring-primary/40 active:bg-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                          selected.has(draft.index) && 'font-semibold text-primary',
                        )}
                      >
                        {selected.has(draft.index) ? (
                          <Check className="h-4 w-4 text-primary" strokeWidth={3} aria-hidden="true" />
                        ) : null}
                        {installment ? (
                          <Parcela atual={installment.current} total={installment.total} />
                        ) : (
                          <span>{stubDate(draft.occurredOnText)}</span>
                        )}
                      </button>
                    }
                    marcas={flags.map((flag) => FLAG_SELO[flag])}
                    valor={
                      amount === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <Money value={amount} sign={rowAmountSign(sourceKind, amount)} />
                      )
                    }
                    footer={
                      isOpen ? (
                        <div id={editorId} className="flex flex-col gap-3">
                          {draft.lowConfidence ? (
                            <Faixa tone="attention" title="Baixa confiança: confira o texto original">
                              <p className="break-words">{draft.rawDescription || 'Texto original não reconhecido.'}</p>
                            </Faixa>
                          ) : null}
                          {isInformational ? (
                            <Faixa tone="attention" title="Linha informativa — valor R$ 0,00, nem despesa nem receita.">
                              <p>Não é importada. Se o valor estiver errado, corrija-o abaixo e marque a linha.</p>
                            </Faixa>
                          ) : null}
                          {isPayment ? (
                            <Faixa
                              tone="attention"
                              title="Pagamento da fatura anterior — pertence ao extrato da conta, não ao cartão."
                            >
                              <p>
                                Incluir aqui conta o valor duas vezes quando o extrato da conta entrar. Marque só se
                                quiser registrar o pagamento manualmente como exceção.
                              </p>
                            </Faixa>
                          ) : null}
                          {invalid ? (
                            <Faixa tone="danger">
                              <span>Complete os campos desta linha para poder confirmar.</span>
                            </Faixa>
                          ) : null}

                          <div className="grid gap-3 sm:grid-cols-4">
                            <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                              Data
                              <DateField
                                value={draft.occurredOnText}
                                aria-label={rowFieldLabel('Data', rowNumber, label)}
                                onChange={(iso) => updateDraft(draft.index, { occurredOnText: iso })}
                              />
                            </label>
                            <div className="flex flex-col gap-1 text-sm">
                              <span className="font-medium text-foreground">Competência</span>
                              <span className="flex h-11 items-center rounded-2xl border border-border/70 bg-muted px-3 font-medium sm:h-9">
                                {competence === null ? '—' : competenceLong(competence)}
                              </span>
                            </div>
                            <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                              Valor
                              <Input
                                value={draft.amountText}
                                onChange={(event) => updateDraft(draft.index, { amountText: event.target.value })}
                                inputMode="decimal"
                                aria-label={rowFieldLabel('Valor', rowNumber, label)}
                                aria-invalid={invalid && amount === null ? true : undefined}
                              />
                            </label>
                            <label className="flex flex-col gap-1 text-sm font-medium text-foreground sm:col-span-4">
                              Descrição
                              <Input
                                value={draft.description}
                                onChange={(event) => updateDraft(draft.index, { description: event.target.value })}
                                aria-label={rowFieldLabel('Descrição', rowNumber, label)}
                                aria-invalid={invalid && draft.description.trim() === '' ? true : undefined}
                              />
                            </label>
                          </div>

                          <div className="flex flex-col gap-2 border-t border-border pt-3">
                            <Checkbox
                              checked={draft.installmentEnabled}
                              aria-label={rowFieldLabel('Parcelada', rowNumber, label)}
                              onChange={(event) =>
                                updateDraft(draft.index, {
                                  installmentEnabled: event.target.checked,
                                  installmentCurrentText: event.target.checked
                                    ? draft.installmentCurrentText || '1'
                                    : '',
                                  installmentTotalText: event.target.checked
                                    ? draft.installmentTotalText || '2'
                                    : '',
                                })
                              }
                              label="Esta linha é parcelada"
                            />
                            {draft.installmentEnabled ? (
                              <div className="grid max-w-md grid-cols-2 gap-3">
                                <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                                  Parcela atual
                                  <Input
                                    type="number"
                                    min={1}
                                    max={99}
                                    value={draft.installmentCurrentText}
                                    aria-label={rowFieldLabel('Parcela atual', rowNumber, label)}
                                    onChange={(event) =>
                                      updateDraft(draft.index, { installmentCurrentText: event.target.value })
                                    }
                                  />
                                </label>
                                <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                                  Total de parcelas
                                  <Input
                                    type="number"
                                    min={1}
                                    max={99}
                                    value={draft.installmentTotalText}
                                    aria-label={rowFieldLabel('Total de parcelas', rowNumber, label)}
                                    onChange={(event) =>
                                      updateDraft(draft.index, { installmentTotalText: event.target.value })
                                    }
                                  />
                                </label>
                              </div>
                            ) : null}
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                              Categoria
                              <Select
                                value={draft.suggestedCategoryId ?? ''}
                                aria-label={rowFieldLabel('Categoria', rowNumber, label)}
                                onChange={(event) =>
                                  updateDraft(draft.index, { suggestedCategoryId: event.target.value || null })
                                }
                              >
                                <option value="">Sem categoria</option>
                                {categoryOptions.map((category) => (
                                  <option key={category.id} value={category.id}>
                                    {category.label}
                                  </option>
                                ))}
                              </Select>
                            </label>
                            <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                              Responsável
                              <Select
                                value={draft.suggestedMemberId ?? ''}
                                aria-label={rowFieldLabel('Responsável', rowNumber, label)}
                                onChange={(event) =>
                                  updateDraft(draft.index, { suggestedMemberId: event.target.value || null })
                                }
                              >
                                <option value="">Família</option>
                                {members.map((member) => (
                                  <option key={member.id} value={member.id}>
                                    {member.name}
                                  </option>
                                ))}
                              </Select>
                            </label>
                          </div>

                          <div className="bg-muted p-3 text-xs text-muted-foreground">
                            <p className="font-medium text-foreground">Texto original preservado</p>
                            <p className="mt-1 break-words">{draft.rawDescription || 'Sem texto original.'}</p>
                          </div>
                        </div>
                      ) : null
                    }
                  >
                    <div className="flex min-w-0 items-center gap-1">
                      <button
                        id={`linha-${draft.index}-abrir`}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? editorId : undefined}
                        aria-label={`${isOpen ? 'Fechar' : 'Abrir'} a linha ${rowNumber}, ${label || 'sem descrição'}`}
                        onClick={() => toggleOpened(draft.index)}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-6"
                      >
                        <span className="truncate">{label || 'Sem descrição'}</span>
                      </button>
                      <Checkbox
                        checked={draft.include}
                        aria-label={rowFieldLabel(
                          isDuplicate ? 'Incluir duplicada' : isPayment ? 'Incluir pagamento' : 'Incluir',
                          rowNumber,
                          label,
                        )}
                        onChange={(event) =>
                          updateDraft(draft.index, {
                            include: event.target.checked,
                            forceDuplicate: isDuplicate && event.target.checked,
                          })
                        }
                        label="Incluir"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {installment ? `${stubDate(draft.occurredOnText)} · ` : ''}
                      <RowCategoryPicker
                        value={draft.suggestedCategoryId}
                        name={draft.suggestedCategoryId ? (categoryName.get(draft.suggestedCategoryId) ?? 'Categoria') : 'Sem categoria'}
                        options={categoryOptions}
                        rowContext={`linha ${rowNumber}, ${label || 'sem descrição'}`}
                        onChange={(categoryId) => {
                          // Mesma categoria: nada muda, entao nada de foco a armar.
                          if (categoryId === draft.suggestedCategoryId) {
                            focusAfterChange.current = null;
                            return;
                          }
                          focusAfterChange.current = {
                            from: draft.index,
                            neighbor: focusTargetAfterRemoval(
                              visibleDrafts.map((item) => item.index),
                              draft.index,
                            ),
                          };
                          updateDraft(draft.index, { suggestedCategoryId: categoryId });
                        }}
                      />
                      {' · '}
                      {draft.suggestedMemberId ? (memberName.get(draft.suggestedMemberId) ?? 'Responsável') : 'Família'}
                      {competence !== null ? ` · ${competenceLong(competence)}` : ''}
                    </p>
                    {note && !isOpen ? <p className="text-xs text-muted-foreground">{note}</p> : null}
                  </Canhoto>
                </li>
              );
            })}
          </ul>
          </div>

          {/* Legenda e atalhos (impeccable clarify): o extenso lidera; a letra vira apoio. */}
          <div className="flex items-start gap-x-6 gap-y-1 border-t border-border pt-1">
            <SeloLegend estados={['Incompleta', 'Baixa confiança', 'Duplicada', 'Pagamento', 'Informativa', 'Não categorizado']} />
            <ShortcutLegend
              atalhos={[
                { keys: <kbd className="num rounded-md border border-border/70 bg-secondary px-1.5 py-0.5">J</kbd>, label: 'próxima linha sinalizada' },
                { keys: <kbd className="num rounded-md border border-border/70 bg-secondary px-1.5 py-0.5">K</kbd>, label: 'linha sinalizada anterior' },
              ]}
            />
          </div>
        </div>

        <StillHeldColumn stillHeld={calculation.stillHeld} recalculating={recalculating} />
      </div>

      <Placar
        position="sticky"
        collapsible
        title="Lote"
        items={[
          {
            label: 'Total da fatura',
            value:
              figures.reportedCents === null ? (
                <span className="text-sm font-normal text-muted-foreground">não impresso</span>
              ) : (
                <Money value={figures.reportedCents} sign="never" />
              ),
          },
          { label: 'Incluído', value: <Money value={figures.includedCents} sign="never" /> },
          {
            label: 'Diferença',
            primary: true,
            tone: figures.tone,
            value:
              figures.differenceCents === null ? (
                <span className="text-sm font-normal text-muted-foreground">sem total para conferir</span>
              ) : (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Money value={figures.differenceCents} />
                  {figures.tone === 'ok' ? <Carimbo tone="ok">Confere</Carimbo> : null}
                  {figures.tone === 'danger' ? <Carimbo tone="danger">Diverge</Carimbo> : null}
                </span>
              ),
          },
        ]}
        action={(expanded) => {
          const diverge = figures.tone === 'danger' && figures.differenceCents !== null;
          const confirmLabel = diverge
            ? confirmWithDifferenceLabel(formatBRL(Math.abs(figures.differenceCents ?? 0) as Cents, { sign: 'never' }))
            : 'Confirmar importação';
          return (
            <div className={cn('flex flex-col gap-1 sm:items-end', expanded ? 'w-full items-stretch' : 'items-end')}>
              {/* Divergindo, a ação primária é achar o que pode faltar; confirmar continua permitido, mas como contorno. */}
              {diverge ? (
                <Button type="button" className={expanded ? 'w-full sm:w-auto' : 'sm:w-auto'} onClick={showWhatMayBeMissing}>
                  <span className="sm:hidden">{expanded ? 'Mostrar o que pode faltar' : 'O que falta?'}</span>
                  <span className="hidden sm:inline">Mostrar o que pode faltar</span>
                </Button>
              ) : null}
              <Button
                type="button"
                variant={diverge ? 'outline' : 'primary'}
                aria-disabled={blockReason !== null}
                aria-describedby="confirmar-motivo"
                aria-label={confirmLabel}
                className={cn(expanded ? 'w-full sm:w-auto' : 'sm:w-auto', diverge && !expanded && 'max-sm:hidden')}
                onClick={handleConfirmClick}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Gravando…' : (
                  <>
                    <span className="sm:hidden">{expanded || diverge ? confirmLabel : 'Confirmar'}</span>
                    <span className="hidden sm:inline">{confirmLabel}</span>
                  </>
                )}
              </Button>
              {/* Fechado no celular o motivo fica só para leitor de tela; aberto e no desktop é visível. */}
              <p
                id="confirmar-motivo"
                className={cn('text-xs text-muted-foreground sm:text-right lg:whitespace-nowrap', expanded ? 'text-right' : 'max-sm:sr-only')}
              >
                {blockReason ?? countLabel(calculation.includedRowsCount, calculation.plannedRowsCount)}
              </p>
            </div>
          );
        }}
      />
    </section>
  );
}
