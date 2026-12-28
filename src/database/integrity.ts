import type { Database } from './database';

/** Checks from docs/DATABASE_DESIGN.md section 6. Each query returns one row per problem. */
const CHECKS = {
  file: "SELECT integrity_check AS problem FROM pragma_integrity_check WHERE integrity_check <> 'ok'",
  references: 'SELECT "table" AS problem FROM pragma_foreign_key_check',
  ledger_sum: 'SELECT 1 AS problem WHERE (SELECT ifnull(sum(amount_minor), 0) FROM entries) <> 0',
  unsealed: 'SELECT id AS problem FROM transactions WHERE sealed = 0',
  corrections: `SELECT e.ledger_account_id AS problem FROM entries e
                  LEFT JOIN v_live_transactions t ON t.id = e.transaction_id
                 WHERE t.id IS NULL GROUP BY 1 HAVING sum(e.amount_minor) <> 0`,
  deleted_accounts: `SELECT a.id AS problem FROM ledger_accounts a WHERE a.deleted_at IS NOT NULL
                      AND EXISTS (SELECT 1 FROM entries e JOIN v_live_transactions t ON t.id = e.transaction_id WHERE e.ledger_account_id = a.id)`,
  attachments: `SELECT id AS problem FROM attachments WHERE
                  (owner_type = 'transaction' AND owner_id NOT IN (SELECT id FROM transactions)) OR
                  (owner_type = 'loan' AND owner_id NOT IN (SELECT id FROM loans)) OR
                  (owner_type = 'contact' AND owner_id NOT IN (SELECT id FROM contacts))`,
} as const;

export type IntegrityProblem = keyof typeof CHECKS;

export async function findIntegrityProblems(db: Database): Promise<IntegrityProblem[]> {
  const problems: IntegrityProblem[] = [];
  for (const [name, sql] of Object.entries(CHECKS)) {
    if ((await db.all(sql)).length > 0) problems.push(name as IntegrityProblem);
  }
  return problems;
}
