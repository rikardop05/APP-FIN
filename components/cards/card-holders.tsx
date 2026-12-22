'use client';

import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';

import { Button, Faixa, Input, Select } from '@/components/ui-kit';

import {
  buildHolderBody,
  deleteHolderQuestion,
  HOLDERS_NOTE,
  holderConfirmation,
  holderRows,
  holderSubmitHint,
  looksLikeFullCardNumber,
  type HolderEvent,
  type HolderFormErrors,
  type HolderRow,
} from './holders';
import { Field } from './form-fields';
import { cardListSchema, type CardList, type CardRecord } from './schemas';

type CardHoldersProps = {
  card: CardRecord;
  members: CardList['members'];
  /** A API devolve a lista de cartões já atualizada; a tela a adota. */
  onUpdated: (next: CardList) => void;
};

async function readCardList(response: Response): Promise<CardList> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // As rotas respondem `{ error: mensagem em pt-BR }`: a pessoa vê o motivo real.
    const message =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : 'Não foi possível concluir a operação.';
    throw new Error(message);
  }
  const parsed = cardListSchema.safeParse(body);
  if (!parsed.success) throw new Error('A resposta do servidor está inválida.');
  return parsed.data;
}

/**
 * "Finais e responsáveis" (decisão 20): lista, adiciona e remove o mapeamento final (4 dígitos) ->
 * membro de UM cartão. Opcional, e a nota explica que só o Mercado Pago imprime o final na fatura hoje.
 */
export function CardHolders({ card, members, onUpdated }: CardHoldersProps) {
  const rows = holderRows(card.holders, members);
  const [last4, setLast4] = useState('');
  const [memberId, setMemberId] = useState('');
  const [errors, setErrors] = useState<HolderFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [event, setEvent] = useState<HolderEvent | null>(null);
  const [busy, setBusy] = useState(false);
  /** Final aguardando confirmação de remoção (diálogo do mundo, nada de `confirm` nativo). */
  const [pendingRemove, setPendingRemove] = useState<HolderRow | null>(null);

  const hint = holderSubmitHint(card.holders, last4, members);
  const idPrefix = `holder-${card.id}`;

  async function submit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const built = buildHolderBody({ last4, memberId }, members);
    if (!built.ok) {
      setErrors(built.errors);
      setFailure(null);
      // Número de cartão inteiro não fica escrito na tela (nem é enviado).
      if (looksLikeFullCardNumber(last4)) setLast4('');
      document.getElementById(built.errors.last4 ? `${idPrefix}-last4` : `${idPrefix}-member`)?.focus();
      return;
    }
    const replacing = hint !== null;
    setBusy(true);
    setErrors({});
    setFailure(null);
    setEvent(null);
    try {
      const response = await fetch(`/api/cards/${card.id}/holders`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(built.body),
      });
      onUpdated(await readCardList(response));
      setEvent(replacing ? 'replaced' : 'created');
      setLast4('');
      setMemberId('');
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Não foi possível salvar o final.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: HolderRow) {
    setBusy(true);
    setFailure(null);
    setEvent(null);
    try {
      const response = await fetch(`/api/cards/${card.id}/holders/${row.id}`, { method: 'DELETE' });
      onUpdated(await readCardList(response));
      setEvent('deleted');
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Não foi possível remover o final.');
    } finally {
      setBusy(false);
      setPendingRemove(null);
    }
  }

  return (
    <details className="mt-5 border-t border-border pt-2" open={rows.length > 0}>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
        <span>
          Finais e responsáveis <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
        </span>
      </summary>
      <p className="mt-2 text-sm text-muted-foreground">{HOLDERS_NOTE}</p>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nenhum final cadastrado neste cartão.</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-border rounded-2xl border border-border/70">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                <span className="font-medium tabular-nums">{row.display}</span>
                <span className="text-muted-foreground"> · {row.memberName ?? '—'}</span>
              </span>
              <Button variant="ghost" size="sm" className="hover:text-destructive focus-visible:text-destructive" aria-label={`Remover o final ${row.last4}`} disabled={busy} onClick={() => setPendingRemove(row)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {pendingRemove ? (
        <Faixa tone="attention" title="Remover este final?" className="mt-3">
          <p>{deleteHolderQuestion(pendingRemove)} O mapeamento some, sem mexer nos lançamentos.</p>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" size="sm" onClick={() => setPendingRemove(null)} disabled={busy}>
              Manter
            </Button>
            <Button variant="destructive" size="sm" onClick={() => void remove(pendingRemove)} disabled={busy}>
              {busy ? 'Removendo…' : 'Remover'}
            </Button>
          </div>
        </Faixa>
      ) : null}

      <form className="mt-4 flex flex-col gap-3" onSubmit={(e) => void submit(e)} noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Final do cartão (4 dígitos)" htmlFor={`${idPrefix}-last4`} error={errors.last4}>
            <Input
              id={`${idPrefix}-last4`}
              value={last4}
              onChange={(e) => {
                setLast4(e.target.value);
                setErrors((current) => ({ ...current, last4: undefined }));
                setEvent(null);
              }}
              inputMode="numeric"
              autoComplete="off"
              placeholder="1234"
            />
          </Field>
          <Field label="Responsável" htmlFor={`${idPrefix}-member`} error={errors.memberId}>
            <Select
              id={`${idPrefix}-member`}
              value={memberId}
              onChange={(e) => {
                setMemberId(e.target.value);
                setErrors((current) => ({ ...current, memberId: undefined }));
                setEvent(null);
              }}
            >
              <option value="">Escolha…</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        {hint ? <p className="text-xs text-warning">{hint}</p> : null}
        {failure ? <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{failure}</p> : null}
        {event ? <p className="rounded-2xl border border-success/50 bg-success-soft px-3 py-2 text-sm font-medium text-foreground" role="status">{holderConfirmation(event)}</p> : null}
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={busy}>{busy ? 'Salvando…' : hint ? 'Trocar responsável' : 'Adicionar final'}</Button>
        </div>
      </form>
    </details>
  );
}
