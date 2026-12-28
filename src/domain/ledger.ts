import type { LocalDate } from './dates';
import { MAX_MINOR, type Minor, minor } from './money';

export type LedgerClass = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export type LedgerKind = 'account' | 'category' | 'system';
export type OverdraftPolicy = 'block' | 'warn' | 'allow';

export const TRANSACTION_TYPES = [
  'opening_balance',
  'income',
  'expense',
  'transfer',
  'journal',
  'loan_disbursement',
  'loan_repayment',
  'loan_write_off',
  'adjustment',
  'reversal',
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const SYSTEM = {
  openingEquity: 'sys_opening_equity',
  adjustments: 'sys_adjustments',
  loansReceivable: 'sys_loans_receivable',
  loansPayable: 'sys_loans_payable',
} as const;

export const TRANSFER_FEES = 'cat_transfer_fees';
export const MAX_LINES = 10;

/** A positive amount is a debit, a negative amount is a credit. */
export type Line = { accountId: string; amount: Minor; loanId?: string };

const debit = (accountId: string, amount: Minor): Line => ({ accountId, amount });
const credit = (accountId: string, amount: Minor): Line => ({ accountId, amount: minor(-amount) });

export const sumLines = (lines: readonly { amount: number }[]): Minor => minor(lines.reduce((sum, l) => sum + l.amount, 0));

/** Assets and expenses grow with debits; everything else grows with credits. */
export const natural = (ledgerClass: LedgerClass, amount: number): Minor =>
  minor(ledgerClass === 'asset' || ledgerClass === 'expense' ? amount : amount === 0 ? 0 : -amount);

/* Posting rules: docs/FINANCIAL_ENGINE.md section 3. */

/** `balance` is the natural balance: money held in an asset account, money owed on a credit card. */
export const openingLines = (accountId: string, ledgerClass: LedgerClass, balance: Minor): Line[] => {
  const amount = natural(ledgerClass, balance);
  return [debit(accountId, amount), credit(SYSTEM.openingEquity, amount)];
};

export const incomeLines = (accountId: string, categoryId: string, amount: Minor): Line[] => [
  debit(accountId, amount),
  credit(categoryId, amount),
];

export const expenseLines = (accountId: string, categoryId: string, amount: Minor): Line[] => [
  debit(categoryId, amount),
  credit(accountId, amount),
];

export const transferLines = (fromId: string, toId: string, amount: Minor, fee: Minor = minor(0)): Line[] => [
  debit(toId, amount),
  ...(fee > 0 ? [debit(TRANSFER_FEES, fee)] : []),
  credit(fromId, minor(amount + fee)),
];

/** `change` is the natural change needed to reach the real balance. */
export const adjustmentLines = (accountId: string, ledgerClass: LedgerClass, change: Minor): Line[] => {
  const amount = natural(ledgerClass, change);
  return [debit(accountId, amount), credit(SYSTEM.adjustments, amount)];
};

export const reversalLines = (lines: readonly Line[]): Line[] => lines.map((l) => ({ ...l, amount: minor(-l.amount) }));

export type PostedAccount = { id: string; kind: LedgerKind; class: LedgerClass };
const LOAN_SYSTEM: readonly string[] = [SYSTEM.loansReceivable, SYSTEM.loansPayable];

export type LineProblem = 'invalid_lines' | 'same_account' | 'wrong_category' | 'system_account';

/** Checks that the lines are balanced and make sense for the type. Null means they do. */
export function checkLines(type: TransactionType, lines: readonly Line[], accounts: ReadonlyMap<string, PostedAccount>): LineProblem | null {
  const valid = (n: number) => Number.isSafeInteger(n) && n !== 0 && Math.abs(n) <= MAX_MINOR;
  if (lines.length < 2 || lines.length > MAX_LINES || !lines.every((l) => valid(l.amount)) || sumLines(lines) !== 0) {
    return 'invalid_lines';
  }
  const detailed = lines.map((l) => ({ ...l, ...accounts.get(l.accountId)! }));
  const own = detailed.filter((l) => l.kind === 'account');
  const categories = detailed.filter((l) => l.kind === 'category');
  const system = detailed.filter((l) => l.kind === 'system');

  switch (type) {
    case 'income':
    case 'expense': {
      if (own.length !== 1 || categories.length !== 1 || system.length > 0) return 'invalid_lines';
      const direction = type === 'income' ? own[0].amount > 0 : own[0].amount < 0;
      return categories[0].class !== type ? 'wrong_category' : direction ? null : 'invalid_lines';
    }
    case 'transfer':
      if (own.length !== 2 || categories.length > 1 || system.length > 0) return 'invalid_lines';
      if (own[0].id === own[1].id) return 'same_account';
      return categories.every((c) => c.class === 'expense' && c.amount > 0) ? null : 'wrong_category';
    case 'journal':
      return system.length > 0 ? 'system_account' : null;
    case 'opening_balance':
    case 'adjustment': {
      const expected = type === 'adjustment' ? SYSTEM.adjustments : SYSTEM.openingEquity;
      return own.length === 1 && system.length === 1 && categories.length === 0 && system[0].id === expected ? null : 'invalid_lines';
    }
    case 'loan_disbursement':
    case 'loan_repayment':
    case 'loan_write_off': {
      const loan = system.filter((l) => LOAN_SYSTEM.includes(l.id));
      const other = detailed.filter((l) => !loan.includes(l));
      if (loan.length !== 1 || !loan[0].loanId || other.length !== 1) return 'invalid_lines';
      const [side] = other;
      const fits =
        type === 'loan_write_off'
          ? side.kind === 'category'
          : side.kind === 'account' || (type === 'loan_disbursement' && side.id === SYSTEM.openingEquity);
      return fits ? null : 'invalid_lines';
    }
    default:
      return null;
  }
}

export type BalanceVerdict = 'ok' | 'confirm' | 'insufficient' | 'over_limit';

/** Balances are natural. Only an operation that makes the situation worse is questioned. */
export function checkBalance(
  account: { class: LedgerClass; overdraftPolicy: OverdraftPolicy; creditLimit: number | null },
  before: number,
  after: number
): BalanceVerdict {
  if (account.class === 'liability') {
    return account.creditLimit !== null && after > account.creditLimit && after > before ? 'over_limit' : 'ok';
  }
  if (after >= 0 || after >= before || account.overdraftPolicy === 'allow') return 'ok';
  return account.overdraftPolicy === 'block' ? 'insufficient' : 'confirm';
}

export type DetailedLine = Line & { kind: LedgerKind; class: LedgerClass; name: string; icon: string | null; color: string | null };

/** What a list row shows for a transaction. */
export function summarize(type: TransactionType, lines: readonly DetailedLine[]) {
  const own = lines.filter((l) => l.kind === 'account');
  const category = lines.find((l) => l.kind === 'category');
  const from = own.find((l) => l.amount < 0);
  const to = own.find((l) => l.amount > 0);
  const debits = (list: readonly DetailedLine[]) => sumLines(list.filter((l) => l.amount > 0));
  return {
    /** A transfer shows the amount that arrived; its fee is shown separately. */
    amount: debits(type === 'transfer' ? own : lines),
    fee: type === 'transfer' && category ? category.amount : minor(0),
    category,
    from,
    to,
    account: own[0],
  };
}

export type JournalStatus = 'posted' | 'reversed' | 'corrected';

export const journalStatus = (reversedBy: string | null, replacedBy: string | null): JournalStatus =>
  replacedBy ? 'corrected' : reversedBy ? 'reversed' : 'posted';

export const voucherPrefix = (date: LocalDate, deviceCode: string) => `JV-${date.slice(2, 4)}${date.slice(5, 7)}-${deviceCode}-`;

/** Categories the app itself posts to. They can be renamed but not archived. */
export const REQUIRED_CATEGORIES: readonly string[] = [TRANSFER_FEES, 'cat_loan_write_off', 'cat_loan_forgiven'];
