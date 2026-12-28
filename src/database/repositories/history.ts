import type { LocalDate } from '@/domain/dates';
import { type DetailedLine, journalStatus, summarize, type TransactionType } from '@/domain/ledger';
import { type Minor, parseAmount } from '@/domain/money';

import type { Database, SqlValue } from '../database';
import { query } from '../query';

export type HistoryFilter = {
  text: string;
  from: LocalDate | null;
  to: LocalDate | null;
  type: TransactionType | null;
  accountId: string | null;
  categoryId: string | null;
  /** Also shows corrected transactions and their reversals. */
  corrections: boolean;
  loanId?: string;
};

export const NO_FILTER: HistoryFilter = {
  text: '', from: null, to: null, type: null, accountId: null, categoryId: null, corrections: false,
};

export type HistoryRow = {
  id: string;
  type: TransactionType;
  txn_date: LocalDate;
  created_at: number;
  note: string | null;
  reference_no: string | null;
  voucher_no: string | null;
  reverses_id: string | null;
  replaces_id: string | null;
  reversed_by: string | null;
  replaced_by: string | null;
  original_type: TransactionType | null;
  loan_id: string | null;
  loan_direction: 'received' | 'provided' | null;
  contact_name: string | null;
  has_images: 0 | 1;
  lines: string;
};

const TABLES = ['transactions', 'entries', 'ledger_accounts', 'attachments', 'loans', 'contacts'];

const COLUMNS = `t.id, t.type, t.txn_date, t.created_at, t.note, t.reference_no, t.reverses_id, t.replaces_id,
  (SELECT r.id FROM transactions r WHERE r.reverses_id = t.id) AS reversed_by,
  (SELECT r.id FROM transactions r WHERE r.replaces_id = t.id) AS replaced_by,
  (SELECT o.type FROM transactions o WHERE o.id = t.reverses_id) AS original_type,
  t.loan_id, (SELECT l.direction FROM loans l WHERE l.id = t.loan_id) AS loan_direction,
  (SELECT c.full_name FROM loans l JOIN contacts c ON c.id = l.contact_id WHERE l.id = t.loan_id) AS contact_name,
  ifnull(t.voucher_no, (SELECT o.voucher_no FROM transactions o WHERE o.id = t.reverses_id)) AS voucher_no,
  EXISTS (SELECT 1 FROM attachments i WHERE i.owner_type = 'transaction' AND i.owner_id = t.id AND i.deleted_at IS NULL) AS has_images,
  (SELECT json_group_array(json_object('accountId', e.ledger_account_id, 'amount', e.amount_minor, 'kind', a.kind,
                                       'class', a.class, 'name', a.name, 'icon', a.icon, 'color', a.color))
     FROM entries e JOIN ledger_accounts a ON a.id = e.ledger_account_id WHERE e.transaction_id = t.id) AS lines`;

export function historyQuery(filter: HistoryFilter, limit: number) {
  const where: string[] = [];
  const params: SqlValue[] = [];
  const add = (sql: string, ...values: SqlValue[]) => {
    where.push(sql);
    params.push(...values);
  };
  const posted = 'EXISTS (SELECT 1 FROM entries e WHERE e.transaction_id = t.id AND e.ledger_account_id = ?)';

  if (filter.from) add('t.txn_date >= ?', filter.from);
  if (filter.to) add('t.txn_date <= ?', filter.to);
  if (filter.type) add('t.type = ?', filter.type);
  if (filter.accountId) add(posted, filter.accountId);
  if (filter.categoryId) add(posted, filter.categoryId);
  if (filter.loanId) add('t.loan_id = ?', filter.loanId);

  const text = filter.text.trim();
  if (text) {
    const like = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    const amount = parseAmount(text);
    add(
      `(t.note LIKE ? ESCAPE '\\' OR t.voucher_no LIKE ? ESCAPE '\\' OR t.reference_no LIKE ? ESCAPE '\\' OR EXISTS (
          SELECT 1 FROM loans l JOIN contacts c ON c.id = l.contact_id WHERE l.id = t.loan_id AND c.full_name LIKE ? ESCAPE '\\') OR EXISTS (
          SELECT 1 FROM entries e JOIN ledger_accounts a ON a.id = e.ledger_account_id
           WHERE e.transaction_id = t.id AND a.kind <> 'system' AND (a.name LIKE ? ESCAPE '\\' OR abs(e.amount_minor) = ?)))`,
      like, like, like, like, like, amount.ok ? amount.value : -1
    );
  }
  return query<HistoryRow>(
    TABLES,
    `SELECT ${COLUMNS} FROM ${filter.corrections ? 'transactions' : 'v_live_transactions'} t
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY t.txn_date DESC, t.created_at DESC, t.id DESC LIMIT ?`,
    [...params, limit]
  );
}

export const transactionById = (id: string) => query<HistoryRow>(TABLES, `SELECT ${COLUMNS} FROM transactions t WHERE t.id = ?`, [id]);

/** Every version of a transaction, oldest first, without the reversals. */
export const versionsOf = (id: string) =>
  query<HistoryRow>(
    TABLES,
    `WITH RECURSIVE
       older (id) AS (SELECT ? UNION SELECT t.replaces_id FROM transactions t JOIN older o ON o.id = t.id WHERE t.replaces_id IS NOT NULL),
       newer (id) AS (SELECT ? UNION SELECT t.id FROM transactions t JOIN newer n ON t.replaces_id = n.id)
     SELECT ${COLUMNS} FROM transactions t WHERE t.id IN (SELECT id FROM older UNION SELECT id FROM newer)
     ORDER BY t.created_at, t.replaces_id IS NOT NULL, t.id`,
    [id, id]
  );

export function readHistory(row: HistoryRow) {
  const lines = JSON.parse(row.lines) as DetailedLine[];
  const type = row.original_type ?? row.type;
  // A reversal has the opposite signs; the row describes the transaction it cancels.
  const facing = row.type === 'reversal' ? lines.map((l) => ({ ...l, amount: -l.amount as Minor })) : lines;
  return { type, isReversal: row.type === 'reversal', lines, status: journalStatus(row.reversed_by, row.replaced_by), ...summarize(type, facing) };
}

export type PeriodTotals = { income: Minor; expense: Minor };

/** One row with income and expense of the period. Transfers, loans and corrections are not in these classes. */
export const periodTotals = (from: LocalDate, to: LocalDate) =>
  query<PeriodTotals>(
    ['transactions', 'entries'],
    `SELECT ifnull(sum(CASE WHEN a.class = 'income' THEN -e.amount_minor END), 0) AS income,
            ifnull(sum(CASE WHEN a.class = 'expense' THEN e.amount_minor END), 0) AS expense
       FROM transactions t CROSS JOIN entries e ON e.transaction_id = t.id CROSS JOIN ledger_accounts a ON a.id = e.ledger_account_id
      WHERE t.txn_date BETWEEN ? AND ? AND a.kind = 'category'`,
    [from, to]
  );

/** The account and category of the latest transaction of this type, to preselect in the form. */
export async function lastUsed(db: Pick<Database, 'all'>, type: TransactionType): Promise<string[]> {
  const rows = await db.all<{ id: string }>(
    `SELECT e.ledger_account_id AS id FROM entries e WHERE e.transaction_id =
       (SELECT id FROM v_live_transactions WHERE type = ? ORDER BY created_at DESC, id DESC LIMIT 1) ORDER BY e.line_no`,
    [type]
  );
  return rows.map((r) => r.id);
}
