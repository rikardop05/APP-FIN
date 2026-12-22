-- 2026-12-parcelas-planejadas-na-fatura.sql
-- SCRIPT MANUAL, NAO APLICADO. Nao faz parte de drizzle/ (nao e migration de schema).
--
-- Corrige dados ja importados antes do conserto no commit da importacao:
-- quando a fatura seguinte era confirmada SEM incluir a linha de uma parcela ja
-- projetada (o usuario desmarcava para nao duplicar), a `planned` ficava com
-- statement_id nulo. A fatura nao somava a parcela ja lancada e aparecia como
-- divergente, mesmo com o total impresso certo.
--
-- O codigo novo, em `commitImport`, liga as `planned` de plano da mesma
-- competencia ao statement da fatura. Este script aplica a mesma ligacao aos
-- statements que ja existiam. So faz UPDATE em `transactions.statement_id`
-- (coluna que ja existe); nao altera schema, valores, status nem datas.
--
-- Idempotente: so toca `planned` de plano com statement_id nulo. Reexecutar nao
-- muda nada. Nao liga uma parcela se o mesmo plano+numero ja tem transacao real
-- (`posted`/`reconciled`) na casa, para nao duplicar em caso de dado inconsistente.
--
-- Aplicar na janela do deploy do codigo novo. Fazer backup antes.

-- =====================================================================================
-- DIAGNOSTICO (somente leitura)
-- =====================================================================================
SELECT c.name AS cartao, s.period, s.reported_total_cents,
       COALESCE(SUM(t.amount_cents) FILTER (WHERE t.statement_id = s.id AND t.status IN ('posted', 'planned')), 0) AS total_calculado,
       COUNT(t.id) FILTER (
         WHERE t.status = 'planned'
           AND t.installment_plan_id IS NOT NULL
           AND t.statement_id IS NULL
           AND t.credit_card_id = s.credit_card_id
           AND t.competence = s.period
       ) AS previstas_sem_fatura
FROM statements s
JOIN credit_cards c ON c.id = s.credit_card_id
LEFT JOIN transactions t
  ON t.household_id = c.household_id
 AND t.credit_card_id = s.credit_card_id
 AND t.competence = s.period
GROUP BY s.id, c.name, s.period, s.reported_total_cents
ORDER BY s.period, c.name;

-- =====================================================================================
-- CORRECAO (uma transacao so)
-- =====================================================================================
BEGIN;

UPDATE transactions t
   SET statement_id = s.id
  FROM statements s
  JOIN credit_cards c ON c.id = s.credit_card_id
 WHERE t.household_id = c.household_id
   AND t.credit_card_id = s.credit_card_id
   AND t.competence = s.period
   AND t.status = 'planned'
   AND t.installment_plan_id IS NOT NULL
   AND t.statement_id IS NULL
   AND NOT EXISTS (
     SELECT 1
       FROM transactions sibling
      WHERE sibling.household_id = t.household_id
        AND sibling.installment_plan_id = t.installment_plan_id
        AND sibling.installment_number = t.installment_number
        AND sibling.status IN ('posted', 'reconciled')
   );

-- VALIDACAO: qualquer falha aborta a transacao (nao chega ao COMMIT).
DO $$
DECLARE
  n integer;
BEGIN
  SELECT count(*) INTO n
    FROM transactions t
    JOIN credit_cards c ON c.id = t.credit_card_id
    JOIN statements s ON s.credit_card_id = t.credit_card_id AND s.period = t.competence
   WHERE t.household_id = c.household_id
     AND t.status = 'planned'
     AND t.installment_plan_id IS NOT NULL
     AND t.statement_id IS NULL
     AND NOT EXISTS (
       SELECT 1
         FROM transactions sibling
        WHERE sibling.household_id = t.household_id
          AND sibling.installment_plan_id = t.installment_plan_id
          AND sibling.installment_number = t.installment_number
          AND sibling.status IN ('posted', 'reconciled')
     );
  IF n <> 0 THEN
    RAISE EXCEPTION 'Validacao: % parcela(s) prevista(s) de plano ainda sem statement_id na fatura de mesma competencia.', n;
  END IF;
END
$$;

COMMIT;   -- so e alcancado se o bloco DO acima passou; senao a sessao fica em transacao abortada: ROLLBACK;
