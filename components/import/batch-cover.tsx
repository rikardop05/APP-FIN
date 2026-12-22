import { competenceLong } from '@/components/cashflow/labels';
import { Guilhoche } from '@/components/ui-kit';
import { formatDateBR } from '@/lib/date';
import { bankLabel } from './review-model';
import type { UploadResponse } from './schemas';

type BatchCoverProps = {
  bankKey: string | null;
  sourceName: string;
  /** Competência declarada da fatura (AAAA-MM). */
  competence: string;
  documentDate: UploadResponse['preview']['documentDate'];
  fileName: string;
  rowsRead: number;
};

function Dado({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col bg-card px-4 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

/** Capa do lote em cartão arredondado com identidade suave no topo e dados em blocos claros. */
export function BatchCover({ bankKey, sourceName, competence, documentDate, fileName, rowsRead }: BatchCoverProps) {
  return (
    <section aria-label="Capa do lote" className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-card">
      <Guilhoche className="flex flex-col gap-1 border-b border-border/60 px-5 py-5">
        <h2 className="w-fit rounded-full bg-card/90 px-3 py-1 text-2xl font-bold tracking-tight text-foreground shadow-sm">
          {bankKey === null ? sourceName : `${bankLabel(bankKey)} · ${sourceName}`}
        </h2>
      </Guilhoche>
      <dl className="grid grid-cols-2 gap-px bg-border/60 sm:grid-cols-4">
        <Dado label="Competência">{competenceLong(competence)}</Dado>
        <Dado label={documentDate?.kind === 'statement_date' ? 'Emitida em' : 'Vencimento'}>
          {documentDate ? formatDateBR(documentDate.date) : 'Não impresso'}
        </Dado>
        <Dado label="Linhas lidas">{rowsRead}</Dado>
        <Dado label="Arquivo">
          <span title={fileName}>{fileName}</span>
        </Dado>
      </dl>
    </section>
  );
}
