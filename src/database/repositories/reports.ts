import type { LocalDate } from '@/domain/dates';
import type { TransactionType } from '@/domain/ledger';
import type { Minor } from '@/domain/money';
import type { DayTotals, Range } from '@/domain/periods';

import { query } from '../query';

/* CROSS JOIN fixes the order: first the days of the period, then their lines. Left to itself, SQLite starts from
   the categories and reads every record they ever had. */
/* Figures are defined in docs/FINANCIAL_ENGINE.md section 7. A reversal has its original's date, so the two cancel within a period. */
const MOVES = 'transactions t CROSS JOIN entries e ON e.transaction_id = t.id CROSS JOIN ledger_accounts a ON a.id = e.ledger_account_id';
const TABLES = ['transactions', 'entries', 'ledger_accounts'];

/** Income and expense of each day that has any. */
export const dailyTotals = ({ from, to }: Range) =>
  query<DayTotals>(
    TABLES,
    `SELECT t.txn_date AS date, ifnull(sum(CASE WHEN a.class = 'income' THEN -e.amount_minor END), 0) AS income,
            ifnull(sum(CASE WHEN a.class = 'expense' THEN e.amount_minor END), 0) AS expense
       FROM ${MOVES} WHERE t.txn_date BETWEEN ? AND ? AND a.kind = 'category' GROUP BY t.txn_date ORDER BY t.txn_date`,
    [from, to]
  );

export type CategoryTotal = { id: string; class: 'income' | 'expense'; name: string; icon: string; color: string; total: Minor };

export const categoryTotals = ({ from, to }: Range) =>
  query<CategoryTotal>(
    TABLES,
    `SELECT a.id, a.class, a.name, a.icon, a.color, sum(e.amount_minor) * CASE a.class WHEN 'income' THEN -1 ELSE 1 END AS total
       FROM ${MOVES} WHERE t.txn_date BETWEEN ? AND ? AND a.kind = 'category' GROUP BY a.id HAVING total <> 0 ORDER BY total DESC, a.name`,
    [from, to]
  );

export type AccountTotal = { id: string; class: 'asset' | 'liability'; name: string; icon: string; color: string; money_in: Minor; money_out: Minor };

/** What went into and out of each account. Only transactions that count, or corrections would appear on both sides. */
export const accountTotals = ({ from, to }: Range) =>
  query<AccountTotal>(
    TABLES,
    `SELECT a.id, a.class, a.name, a.icon, a.color, ifnull(sum(CASE WHEN e.amount_minor > 0 THEN e.amount_minor END), 0) AS money_in,
            ifnull(sum(CASE WHEN e.amount_minor < 0 THEN -e.amount_minor END), 0) AS money_out
       FROM v_live_transactions t CROSS JOIN entries e ON e.transaction_id = t.id CROSS JOIN ledger_accounts a ON a.id = e.ledger_account_id
      WHERE t.txn_date BETWEEN ? AND ? AND a.kind = 'account' GROUP BY a.id ORDER BY a.sort_order, a.id`,
    [from, to]
  );

export type CashFlowRow = { type: TransactionType; total: Minor };

/** Why the total available balance changed. The rows add up to the whole change. */
export const cashFlow = ({ from, to }: Range) =>
  query<CashFlowRow>(
    TABLES,
    `SELECT t.type, sum(e.amount_minor) AS total
       FROM v_live_transactions t CROSS JOIN entries e ON e.transaction_id = t.id CROSS JOIN ledger_accounts a ON a.id = e.ledger_account_id
      WHERE t.txn_date BETWEEN ? AND ? AND a.kind = 'account' AND a.class = 'asset' AND a.include_in_total = 1
      GROUP BY t.type HAVING total <> 0 ORDER BY abs(sum(e.amount_minor)) DESC, t.type`,
    [from, to]
  );

export type LoanTotals = { direction: 'received' | 'provided'; new_minor: Minor; settled_minor: Minor };

/** Loans made in the period, and what was repaid or written off. */
export const loanTotals = ({ from, to }: Range) =>
  query<LoanTotals>(
    ['transactions', 'entries', 'loans'],
    `SELECT l.direction, ifnull(sum(CASE WHEN t.type = 'loan_disbursement' THEN abs(e.amount_minor) END), 0) AS new_minor,
            ifnull(sum(CASE WHEN t.type <> 'loan_disbursement' THEN abs(e.amount_minor) END), 0) AS settled_minor
       FROM v_live_transactions t CROSS JOIN entries e ON e.transaction_id = t.id AND e.loan_id IS NOT NULL CROSS JOIN loans l ON l.id = e.loan_id
      WHERE t.txn_date BETWEEN ? AND ? GROUP BY l.direction ORDER BY l.direction`,
    [from, to]
  );

/** The day of the first record, where looking back ends. */
export const firstRecord = query<{ date: LocalDate | null }>(['transactions'], 'SELECT min(txn_date) AS date FROM v_live_transactions');

/** Daily change of the total available balance since a day, to work out earlier balances. */
export const balanceChanges = (from: LocalDate) =>
  query<{ date: LocalDate; change: number }>(
    TABLES,
    `SELECT t.txn_date AS date, sum(e.amount_minor) AS change FROM ${MOVES}
      WHERE t.txn_date >= ? AND a.kind = 'account' AND a.class = 'asset' AND a.include_in_total = 1 GROUP BY t.txn_date`,
    [from]
  );
