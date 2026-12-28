import { monthRange, localDate } from '@/domain/dates';
import type { Minor } from '@/domain/money';

import type { Database } from '../database';
import { createEntity, patchEntity, runOperation } from '../operation';
import { query } from '../query';

/** YYYY-MM */
export type Month = string;

export type BudgetRow = {
  /** Null for the overall budget. */
  category_id: string | null;
  name: string | null;
  icon: string | null;
  color: string | null;
  limit_minor: Minor;
  spent_minor: Minor;
};

/** Budgets in force in a month with what was spent, the overall one first, then the fullest. */
export function budgetsOf(month: Month) {
  const { from, to } = monthRange(localDate(`${month}-01`));
  return query<BudgetRow>(
    ['budgets', 'ledger_accounts', 'transactions', 'entries'],
    `WITH spent AS (
       SELECT a.id, sum(e.amount_minor) AS amount
         FROM transactions t CROSS JOIN entries e ON e.transaction_id = t.id CROSS JOIN ledger_accounts a ON a.id = e.ledger_account_id
        WHERE t.txn_date BETWEEN ? AND ? AND a.kind = 'category' AND a.class = 'expense' GROUP BY a.id),
     budget AS (
       SELECT b.category_id, b.limit_minor,
              row_number() OVER (PARTITION BY ifnull(b.category_id, '') ORDER BY b.effective_month DESC) AS age
         FROM budgets b WHERE b.effective_month <= ?)
     SELECT b.category_id, a.name, a.icon, a.color, b.limit_minor,
            ifnull((SELECT sum(amount) FROM spent s WHERE b.category_id IS NULL OR s.id = b.category_id), 0) AS spent_minor
       FROM budget b LEFT JOIN ledger_accounts a ON a.id = b.category_id
      WHERE b.age = 1 AND b.limit_minor > 0
      ORDER BY b.category_id IS NOT NULL, spent_minor * 1.0 / b.limit_minor DESC, a.sort_order`,
    [from, to, month]
  );
}

/** Applies from `month` until changed again, so earlier months keep the budget they had. Zero ends it. */
export const setBudget = (db: Database, opId: string, categoryId: string | null, limit: Minor, month: Month) =>
  runOperation(db, opId, 'budget.set', async (tx, op) => {
    const id = `bud_${categoryId ?? 'all'}_${month}`;
    const now = Date.now();
    if (await tx.first('SELECT 1 AS found FROM budgets WHERE id = ?', [id])) return patchEntity(tx, op, 'budgets', id, { limit_minor: limit });
    await createEntity(tx, op, 'budgets', { id, category_id: categoryId, effective_month: month, limit_minor: limit, created_at: now, updated_at: now });
  });
