'use client';

import {
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { detectSource, type DetectedSource } from '@/lib/import/detect';
import { readFailureHint } from '@/lib/import/pdf/no-text';
import {
  PASSWORD_FIELD_LABEL,
  PASSWORD_OPTIONAL_LABEL,
  PASSWORD_REQUESTED_HINT,
  isPasswordErrorCode,
  isPasswordFieldOpen,
} from '@/lib/import/pdf/password';
import { Button, Faixa, Input, LoadingBlock, MonthPicker, PageHeader, Picote, Select } from '@/components/ui-kit';
import { describeApiError } from './api-error';
import { DropZone } from './drop-zone';
import { successMessage } from './review-model';
import {
  accountsResponseSchema,
  apiErrorSchema,
  cardsResponseSchema,
  categoriesResponseSchema,
  sourceKindSchema,
  uploadResponseSchema,
  type SourceItem,
  type SourceKind,
  type UploadResponse,
} from './schemas';
import { ImportConfirmation } from './import-confirmation';
import { ImportHistory } from './import-history';
import { keepChosenCard, matchCardForBank, queueLabel } from './pdf-queue';
import type { CategoryNode, MemberItem } from './schemas';

type ImportScreenProps = {
  today: string;
};

const sourceLabels: Record<SourceKind, string> = {
  credit_card: 'Cartão de crédito',
  account: 'Conta bancária',
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunkSize));
  }
  return btoa(binary);
}

function isCompetence(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Mensagem e `code` (quando a rota manda) de uma resposta de erro da API de importação. */
async function readApiFailure(
  response: Response,
  fallback: string,
): Promise<{ message: string; code: string | undefined }> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = apiErrorSchema.safeParse(body);
  return {
    message: describeApiError(parsed.success ? parsed.data.error : null, response.status, fallback),
    code: parsed.success ? parsed.data.code : undefined,
  };
}

async function readApiError(response: Response, fallback: string): Promise<string> {
  return (await readApiFailure(response, fallback)).message;
}

/** Campo de senha do PDF. A senha fica só na memória (RF-IMP-11) e vai no corpo do upload. */
function PasswordField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <label className="flex max-w-sm flex-col gap-1.5 text-sm font-medium text-foreground">
      {PASSWORD_FIELD_LABEL}
      <Input
        type="password"
        value={value}
        autoComplete="new-password"
        onChange={(event) => onChange(event.target.value)}
        placeholder="Digite a senha do PDF"
      />
      <span className="font-normal text-muted-foreground">A senha fica somente na memória e não é salva.</span>
    </label>
  );
}

function SourceFields({
  sourceKind,
  sourceId,
  competence,
  cards,
  accounts,
  loading,
  onSourceKindChange,
  onSourceIdChange,
  onCompetenceChange,
}: {
  sourceKind: SourceKind;
  sourceId: string;
  competence: string;
  cards: SourceItem[];
  accounts: SourceItem[];
  loading: boolean;
  onSourceKindChange: (value: SourceKind) => void;
  onSourceIdChange: (value: string) => void;
  onCompetenceChange: (value: string) => void;
}) {
  const sources = sourceKind === 'credit_card' ? cards : accounts;
  const sourceLabel = sourceLabels[sourceKind];

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        Origem
        <Select
          aria-label="Tipo de origem"
          value={sourceKind}
          onChange={(event) => {
            const parsed = sourceKindSchema.safeParse(event.target.value);
            if (parsed.success) onSourceKindChange(parsed.data);
          }}
        >
          <option value="credit_card">Cartão de crédito</option>
          <option value="account">Conta bancária</option>
        </Select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        {sourceLabel}
        <Select
          aria-label={sourceLabel}
          value={sourceId}
          onChange={(event) => onSourceIdChange(event.target.value)}
          disabled={loading || sources.length === 0}
        >
          <option value="">
            {loading
              ? 'Carregando…'
              : sources.length === 0
              ? sourceKind === 'credit_card'
                ? 'Nenhum cartão ativo'
                : 'Nenhuma conta ativa'
              : `Selecione ${sourceKind === 'credit_card' ? 'o cartão' : 'a conta'}`}
          </option>
          {sources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </Select>
      </label>
      <div className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
        <span>Competência padrão</span>
        <MonthPicker label="Competência padrão" value={competence} onChange={onCompetenceChange} />
      </div>
    </div>
  );
}

function SourceNotice({
  sourceKind,
  cards,
  accounts,
  loading,
}: {
  sourceKind: SourceKind;
  cards: SourceItem[];
  accounts: SourceItem[];
  loading: boolean;
}) {
  if (loading) return null;
  const count = sourceKind === 'credit_card' ? cards.length : accounts.length;
  if (count > 0) return null;

  return (
    <Faixa tone="attention">
      <p>
        Cadastre uma origem ativa antes de enviar a importação.{' '}
        <Link href="/cartoes" className="font-medium underline underline-offset-2">
          Ir para Cartões
        </Link>
      </p>
    </Faixa>
  );
}

function DetectionMessage({ detection }: { detection: DetectedSource }) {
  if (detection.format === 'pdf' && detection.encrypted) {
    return (
      <Faixa tone="attention">
        <span>Este PDF está protegido por senha. Informe a senha da fatura.</span>
      </Faixa>
    );
  }
  if (detection.format === 'pdf') {
    return (
      <Faixa tone="ok">
        <span>PDF reconhecido. O conteúdo será apenas pré-visualizado neste passo.</span>
      </Faixa>
    );
  }
  if (detection.hint === null) return null;

  return (
    <Faixa tone="attention">
      <span>{detection.hint}</span>
    </Faixa>
  );
}

export function ImportScreen({ today }: ImportScreenProps) {
  const [cards, setCards] = useState<SourceItem[]>([]);
  const [accounts, setAccounts] = useState<SourceItem[]>([]);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [sourceKind, setSourceKind] = useState<SourceKind>('credit_card');
  const [sourceId, setSourceId] = useState('');
  const [competence, setCompetence] = useState(today.slice(0, 7));
  const [file, setFile] = useState<File | null>(null);
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [detection, setDetection] = useState<DetectedSource | null>(null);
  const [password, setPassword] = useState('');
  /** O servidor respondeu que o PDF pede senha (ausente ou incorreta): o campo abre sozinho. */
  const [passwordRequested, setPasswordRequested] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [preview, setPreview] = useState<UploadResponse | null>(null);
  const [loadingSources, setLoadingSources] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** O erro veio da leitura do PDF ou do texto: ganha título e dica própria. */
  const [readFailed, setReadFailed] = useState(false);
  const latestFile = useRef<File | null>(null);
  /** Fila de PDFs: os que ainda esperam a vez (o da vez está em `file`) e o total escolhido. Só memória. */
  const [waiting, setWaiting] = useState<File[]>([]);
  const [queueTotal, setQueueTotal] = useState(0);
  /** A fatura da vez não casou com um único cartão: a origem precisa ser confirmada pela pessoa. */
  const [sourcePending, setSourcePending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  /**
   * Incrementado após cada commit bem-sucedido para forçar o `ImportHistory`
   * a refazer o fetch — não há store global; o número em si é irrelevante,
   * só precisa mudar de identidade.
   */
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  /** Recarga das origens (deep link "Tentar de novo" do bloco de carregamento). */
  const [sourcesReloadKey, setSourcesReloadKey] = useState(0);

  const sources = useMemo(
    () => (sourceKind === 'credit_card' ? cards : accounts),
    [accounts, cards, sourceKind],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadSources() {
      setLoadingSources(true);
      try {
        const [cardsResponse, accountsResponse] = await Promise.all([
          fetch('/api/cards', { cache: 'no-store' }),
          fetch('/api/accounts', { cache: 'no-store' }),
        ]);
        if (!cardsResponse.ok) {
          throw new Error(
            await readApiError(cardsResponse, 'Não foi possível carregar os cartões.'),
          );
        }
        if (!accountsResponse.ok) {
          throw new Error(
            await readApiError(accountsResponse, 'Não foi possível carregar as contas.'),
          );
        }
        const cardsBody = cardsResponseSchema.parse(await cardsResponse.json());
        const accountsBody = accountsResponseSchema.parse(
          await accountsResponse.json(),
        );
        const categoriesResponse = await fetch('/api/categories', {
          cache: 'no-store',
        });
        if (!categoriesResponse.ok) {
          throw new Error(
            await readApiError(
              categoriesResponse,
              'Não foi possível carregar as categorias.',
            ),
          );
        }
        const categoriesBody = categoriesResponseSchema.parse(
          await categoriesResponse.json(),
        );
        if (!cancelled) {
          setCards(cardsBody.cards.filter((item) => item.active));
          setAccounts(accountsBody.accounts.filter((item) => item.active));
          setMembers(cardsBody.members);
          setCategories(categoriesBody.categories);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Não foi possível carregar as origens.',
          );
        }
      } finally {
        if (!cancelled) setLoadingSources(false);
      }
    }

    void loadSources();
    return () => {
      cancelled = true;
    };
  }, [sourcesReloadKey]);

  useEffect(() => {
    if (sources.some((source) => source.id === sourceId)) return;
    setSourceId(sources[0]?.id ?? '');
  }, [sourceId, sources]);

  function clearResult() {
    setError(null);
    setReadFailed(false);
    setPreview(null);
    setSuccess(null);
  }

  function handleSourceKindChange(value: SourceKind) {
    setSourceKind(value);
    setSourceId('');
    setSourcePending(false);
    clearResult();
  }

  function handleCompetenceChange(value: string) {
    setCompetence(value);
    clearResult();
    if (value !== '' && !isCompetence(value)) {
      setError('Informe uma competência válida no formato AAAA-MM.');
    }
  }

  /**
   * `fromQueue`: é a próxima fatura de uma fila, não um arquivo que a pessoa acabou de escolher. Na
   * fila o cartão da fatura anterior não vale para a seguinte, então a origem é pedida de novo.
   */
  async function handleFile(selected: File | null, fromQueue = false) {
    latestFile.current = selected;
    setFile(selected);
    setFileBytes(null);
    setPassword('');
    setPasswordRequested(false);
    clearResult();
    if (selected === null) {
      setDetection(null);
      return;
    }

    const bytes = new Uint8Array(await selected.arrayBuffer());
    if (latestFile.current !== selected) return;
    setFileBytes(bytes);
    const detected = detectSource({ fileName: selected.name, content: bytes });
    setDetection(detected);
    if (detected.format === 'pdf') {
      const match = matchCardForBank(detected.bankKey, cards);
      if (match !== null) {
        setSourceKind('credit_card');
        setSourceId(match.id);
        setSourcePending(false);
      } else {
        // O cartão que a pessoa já deixou no seletor fica, a não ser que o arquivo o contradiga:
        // apagá-lo faz parecer que continua escolhido (o upload, então, vai para o cartão errado).
        const chosen =
          sourceKind === 'credit_card'
            ? (cards.find((card) => card.id === sourceId) ?? null)
            : null;
        const keep = !fromQueue && keepChosenCard(detected.bankKey, chosen);
        setSourcePending(!keep && cards.length > 1);
      }
    } else {
      setSourcePending(false);
    }
  }

  /** Escolha de um ou vários arquivos: o primeiro é o da vez, os outros esperam. */
  function handleFiles(files: File[]) {
    setWaiting(files.slice(1));
    setQueueTotal(files.length > 1 ? files.length : 0);
    void handleFile(files[0] ?? null);
  }

  /** Passa para a próxima fatura da fila (confirmada ou pulada). Não grava nada. */
  function advanceQueue() {
    const [next, ...rest] = waiting;
    setWaiting(rest);
    if (next === undefined) return;
    void handleFile(next, true);
  }

  async function uploadFile() {
    if (
      file === null ||
      fileBytes === null ||
      detection?.format !== 'pdf' ||
      sourceId === '' ||
      !isCompetence(competence)
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const body = {
        inputType: 'pdf',
        fileName: file.name,
        contentBase64: bytesToBase64(fileBytes),
        ...(password.length > 0 ? { password } : {}),
        sourceKind,
        sourceId,
        today,
        defaultCompetence: competence,
      };
      const response = await fetch('/api/import/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const failure = await readApiFailure(response, 'Não foi possível processar o PDF.');
        // Senha ausente ou errada: abre o campo, para a pessoa ter onde corrigir.
        setPasswordRequested(isPasswordErrorCode(failure.code));
        throw new Error(failure.message);
      }
      setPreview(uploadResponseSchema.parse(await response.json()));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível processar o PDF.',
      );
      setReadFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function uploadText() {
    if (
      pastedText.trim() === '' ||
      sourceId === '' ||
      !isCompetence(competence)
    ) return;

    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      const response = await fetch('/api/import/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: 'text',
          fileName: 'texto-colado.txt',
          content: pastedText,
          sourceKind,
          sourceId,
          today,
          defaultCompetence: competence,
        }),
      });
      if (!response.ok) {
        throw new Error(
          await readApiError(response, 'Não foi possível processar o texto.'),
        );
      }
      setPreview(uploadResponseSchema.parse(await response.json()));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Não foi possível processar o texto.',
      );
      setReadFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function preventSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  const hasSource = sourceId !== '';
  const canUploadFile =
    file !== null &&
    fileBytes !== null &&
    detection?.format === 'pdf' &&
    hasSource &&
    !sourcePending &&
    isCompetence(competence);
  const canUploadText =
    pastedText.trim() !== '' && hasSource && isCompetence(competence);

  function returnToInput() {
    setPreview(null);
    setError(null);
  }

  function handleCommitted(
    batchId: string,
    reconciled: { plannedReconciled: number; installmentsReconciled: number },
  ) {
    const remaining = waiting.length;
    if (remaining > 0) {
      advanceQueue();
    } else {
      setPreview(null);
      setFile(null);
      setFileBytes(null);
      setDetection(null);
      setPassword('');
      setQueueTotal(0);
      setSourcePending(false);
    }
    setPastedText('');
    setSuccess(
      remaining > 0
        ? `${successMessage(reconciled)} ${remaining === 1 ? 'Falta 1 fatura' : `Faltam ${remaining} faturas`} da fila.`
        : successMessage(reconciled),
    );
    setHistoryRefreshKey((current) => current + 1);
  }

  const position = queueTotal > 0 ? queueTotal - waiting.length : 0;
  const positionLabel = queueLabel(position, queueTotal);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Importar"
        description="Envie o PDF da fatura ou cole o texto de um extrato. Nada é gravado antes da sua confirmação."
      />

      {error ? (
        <Faixa tone="danger" role="alert" title={readFailed ? 'Não foi possível ler esta fatura' : undefined}>
          <span>{error}</span>
          {readFailed ? (
            <span className="text-xs text-muted-foreground">
              {readFailureHint(
                error,
                passwordRequested
                  ? PASSWORD_REQUESTED_HINT
                  : 'Confira se o cartão e a competência estão certos e, em PDF com senha, a senha. Também dá para colar o texto da fatura mais abaixo.',
              )}
            </span>
          ) : null}
        </Faixa>
      ) : null}

      {success ? (
        <Faixa tone="ok" role="status" title="Lote destacado">
          <span>{success}</span>
        </Faixa>
      ) : null}

      {preview && positionLabel ? (
        <p className="text-sm font-medium text-foreground" role="status">
          {positionLabel}: {file?.name}
        </p>
      ) : null}

      {preview ? (
        <ImportConfirmation
          preview={preview}
          sourceKind={preview.sourceKind}
          sourceId={preview.sourceId}
          sourceName={sources.find((source) => source.id === preview.sourceId)?.name ?? 'este cartão'}
          members={members}
          categories={categories}
          defaultCompetence={competence}
          onBack={returnToInput}
          onCommitted={handleCommitted}
        />
      ) : null}

      {!preview ? (
        <>
          <section aria-labelledby="destino-titulo" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="destino-titulo" className="text-lg font-semibold text-foreground">
                Destino da importação
              </h2>
              <p className="text-sm text-muted-foreground">
                Vale para o PDF e para o texto colado.
              </p>
            </div>
            <SourceFields
              sourceKind={sourceKind}
              sourceId={sourcePending ? '' : sourceId}
              competence={competence}
              cards={cards}
              accounts={accounts}
              loading={loadingSources}
              onSourceKindChange={handleSourceKindChange}
              onSourceIdChange={(value) => {
                setSourceId(value);
                setSourcePending(false);
                clearResult();
              }}
              onCompetenceChange={handleCompetenceChange}
            />
            <SourceNotice sourceKind={sourceKind} cards={cards} accounts={accounts} loading={loadingSources} />
          </section>

          <section aria-labelledby="pdf-titulo" className="flex flex-col gap-4 border-t border-border pt-4">
            <div className="flex flex-col gap-1">
              <h2 id="pdf-titulo" className="text-lg font-semibold text-foreground">
                Fatura em PDF
              </h2>
              <p className="text-sm text-muted-foreground">
                Pode escolher várias faturas: elas são conferidas e confirmadas uma por vez.
              </p>
            </div>
            <form onSubmit={preventSubmit} className="flex flex-col gap-4">
              <DropZone file={file} disabled={busy} queueSize={queueTotal} onFiles={handleFiles} />
              {positionLabel ? (
                <p className="text-sm font-medium text-foreground" role="status">
                  {positionLabel}: {file?.name}
                </p>
              ) : null}
              {detection ? <DetectionMessage detection={detection} /> : null}
              {sourcePending && detection?.format === 'pdf' ? (
                <Faixa tone="attention">
                  <span>
                    Não deu para saber de qual cartão é esta fatura. Escolha o cartão em “Destino da importação”.
                  </span>
                </Faixa>
              ) : null}
              {detection?.format === 'pdf' ? (
                isPasswordFieldOpen({ encrypted: detection.encrypted, requested: passwordRequested }) ? (
                  <PasswordField value={password} onChange={setPassword} />
                ) : (
                  <details className="max-w-sm">
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-foreground sm:min-h-9">
                      {PASSWORD_OPTIONAL_LABEL}
                    </summary>
                    <div className="mt-2">
                      <PasswordField value={password} onChange={setPassword} />
                    </div>
                  </details>
                )
              ) : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">PDF é o único formato de arquivo aceito nesta fase.</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {waiting.length > 0 ? (
                    <Button type="button" variant="outline" disabled={busy} onClick={advanceQueue}>
                      Pular esta fatura
                    </Button>
                  ) : null}
                  <Button type="button" disabled={!canUploadFile || busy} onClick={() => void uploadFile()}>
                    {busy ? 'Processando…' : 'Pré-visualizar PDF'}
                  </Button>
                </div>
              </div>
              <LoadingBlock
                loading={loadingSources}
                endText={error === null ? 'Origens carregadas.' : null}
                label="Carregando origens"
                variant="barras"
                count={3}
                retry={() => setSourcesReloadKey((key) => key + 1)}
              />
            </form>
          </section>

          <section aria-labelledby="texto-titulo" className="flex flex-col gap-4 border-t border-border pt-4">
            <div className="flex flex-col gap-1">
              <h2 id="texto-titulo" className="text-lg font-semibold text-foreground">
                Texto colado
              </h2>
              <p className="text-sm text-muted-foreground">
                Cole linhas de qualquer origem. O texto segue para o mesmo preview do PDF.
              </p>
            </div>
            <form onSubmit={preventSubmit} className="flex flex-col gap-4">
              <textarea
                aria-label="Texto para importar"
                value={pastedText}
                onChange={(event) => {
                  setPastedText(event.target.value);
                  clearResult();
                }}
                placeholder="Cole aqui as linhas da fatura ou do extrato…"
                rows={7}
                className="w-full resize-y rounded-2xl border border-border/70 bg-card px-4 py-3 text-base text-foreground shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-primary/15 sm:text-sm"
              />
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">O texto fica nesta tela até você confirmar as linhas.</p>
                <Button type="button" disabled={!canUploadText || busy} onClick={() => void uploadText()}>
                  {busy ? 'Processando…' : 'Pré-visualizar texto'}
                </Button>
              </div>
            </form>
          </section>
        </>
      ) : null}

      <Picote />
      <ImportHistory refreshKey={historyRefreshKey} />
    </div>
  );
}
