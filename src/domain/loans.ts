import type { LocalDate } from './dates';
import { type Line, SYSTEM } from './ledger';
import { type Minor, minor } from './money';

/** received: I borrowed. provided: I lent. */
export type LoanDirection = 'received' | 'provided';

export const LOAN_STATUSES = ['active', 'partially_paid', 'overdue', 'paid', 'overpaid', 'cancelled'] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

/** docs/FINANCIAL_ENGINE.md section 6. The first rule that matches wins. */
export function loanStatus(loan: { principal: number; outstanding: number; dueDate: LocalDate }, today: LocalDate): LoanStatus {
  if (loan.outstanding < 0) return 'overpaid';
  if (loan.principal === 0) return 'cancelled';
  if (loan.outstanding === 0) return 'paid';
  if (loan.dueDate < today) return 'overdue';
  return loan.outstanding < loan.principal ? 'partially_paid' : 'active';
}

export const isOpen = (status: LoanStatus) => status === 'active' || status === 'partially_paid' || status === 'overdue';

/** Lines that move `amount` out of the user's side for a loan provided, or into it for a loan received. */
function loanLines(direction: LoanDirection, otherId: string, amount: Minor, loanId: string): Line[] {
  const out = minor(-amount);
  return direction === 'provided'
    ? [{ accountId: SYSTEM.loansReceivable, amount, loanId }, { accountId: otherId, amount: out }]
    : [{ accountId: otherId, amount }, { accountId: SYSTEM.loansPayable, amount: out, loanId }];
}

const opposite = (lines: Line[]): Line[] => lines.map((l) => ({ ...l, amount: minor(-l.amount) }));

/** Without an account, the loan existed before the app was used and no money moves now. */
export const disbursementLines = (direction: LoanDirection, accountId: string | null, amount: Minor, loanId: string) =>
  loanLines(direction, accountId ?? SYSTEM.openingEquity, amount, loanId);

export const repaymentLines = (direction: LoanDirection, accountId: string, amount: Minor, loanId: string) =>
  opposite(loanLines(direction, accountId, amount, loanId));

/** A loan I gave becomes an expense; a loan forgiven to me becomes income. */
export const writeOffLines = (direction: LoanDirection, amount: Minor, loanId: string) =>
  opposite(loanLines(direction, direction === 'provided' ? 'cat_loan_write_off' : 'cat_loan_forgiven', amount, loanId));
