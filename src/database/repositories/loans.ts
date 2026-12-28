import { randomUUID } from 'expo-crypto';

import { type LocalDate, toLocalDate } from '@/domain/dates';
import { disbursementLines, type LoanDirection, repaymentLines, writeOffLines } from '@/domain/loans';
import type { Minor } from '@/domain/money';

import type { Database } from '../database';
import { createEntity, patchEntity, runOperation } from '../operation';
import { query } from '../query';
import type { StagedImage } from './attachments';
import { type ContactInput, insertContact } from './contacts';
import { asResult, type Confirmed, deleteTransaction, postInOperation, postTransaction, type PostResult } from './transactions';

export type LoanRow = {
  id: string;
  direction: LoanDirection;
  contact_id: string;
  contact_name: string;
  due_date: LocalDate;
  note: string | null;
  principal_minor: Minor;
  outstanding_minor: Minor;
  /** Of the disbursement that counts now. Null for a cancelled loan. */
  loan_date: LocalDate | null;
  disbursement_id: string | null;
  account_id: string | null;
};

const TABLES = ['loans', 'contacts', 'entries', 'transactions'];
const LIVE = "FROM v_live_transactions t WHERE t.loan_id = l.id AND t.type = 'loan_disbursement'";
const SQL = `SELECT l.id, l.direction, l.contact_id, c.full_name AS contact_name, l.due_date, l.note, l.principal_minor, l.outstanding_minor,
    (SELECT t.txn_date ${LIVE}) AS loan_date,
    (SELECT t.id ${LIVE}) AS disbursement_id,
    (SELECT e.ledger_account_id FROM entries e JOIN ledger_accounts a ON a.id = e.ledger_account_id AND a.kind = 'account'
      WHERE e.transaction_id = (SELECT t.id ${LIVE})) AS account_id
  FROM v_loans l JOIN contacts c ON c.id = l.contact_id`;

/** Open loans by due date, then the settled ones. */
export const allLoans = query<LoanRow>(TABLES, `${SQL} ORDER BY l.outstanding_minor = 0, l.due_date, l.created_at, l.id`);
export const loanById = (id: string) => query<LoanRow>(TABLES, `${SQL} WHERE l.id = ?`, [id]);

export type NewLoan = {
  direction: LoanDirection;
  /** An existing contact, or the details of a new one that is created together with the loan. */
  contact: string | ContactInput;
  amount: Minor;
  /** Null for a loan that existed before the app was used. */
  accountId: string | null;
  date: LocalDate;
  dueDate: LocalDate;
  note: string;
  images?: StagedImage[];
};

/** Contact, loan and money movement in one operation. Returns the ID of the loan. */
export function createLoan(db: Database, opId: string, input: NewLoan, confirmed: Confirmed = {}): Promise<PostResult> {
  return asResult(
    runOperation(db, opId, 'loan.create', async (tx, op) => {
      const contactId = typeof input.contact === 'string' ? input.contact : await insertContact(tx, op, input.contact);
      const id = randomUUID();
      const now = Date.now();
      await createEntity(tx, op, 'loans', {
        id, direction: input.direction, contact_id: contactId, due_date: input.dueDate, note: input.note.trim() || null,
        created_at: now, updated_at: now,
      });
      await postInOperation(tx, op, {
        opId,
        type: 'loan_disbursement',
        date: input.date,
        lines: disbursementLines(input.direction, input.accountId, input.amount, id),
        loanId: id,
        images: input.images,
        confirmed,
      });
      return id;
    }).then((id) => id ?? '')
  );
}

/** Due date and note. Neither moves money. */
export const updateLoanTerms = (db: Database, opId: string, id: string, terms: { dueDate: LocalDate; note: string }) =>
  runOperation(db, opId, 'loan.update', (tx, op) =>
    patchEntity(tx, op, 'loans', id, { due_date: terms.dueDate, note: terms.note.trim() || null })
  );

/** Amount, account or date were wrong: corrects the disbursement. */
export function correctLoan(
  db: Database,
  opId: string,
  loan: LoanRow,
  change: { amount: Minor; accountId: string | null; date: LocalDate },
  confirmed?: Confirmed
): Promise<PostResult> {
  return postTransaction(db, {
    opId,
    type: 'loan_disbursement',
    date: change.date,
    lines: disbursementLines(loan.direction, change.accountId, change.amount, loan.id),
    loanId: loan.id,
    replaces: loan.disbursement_id!,
    confirmed,
  });
}

export type Repayment = { amount: Minor; accountId: string; date: LocalDate; note: string; images?: StagedImage[]; replaces?: string };

export const recordRepayment = (db: Database, opId: string, loan: Pick<LoanRow, 'id' | 'direction'>, input: Repayment, confirmed?: Confirmed) =>
  postTransaction(db, {
    opId,
    type: 'loan_repayment',
    date: input.date,
    lines: repaymentLines(loan.direction, input.accountId, input.amount, loan.id),
    loanId: loan.id,
    note: input.note,
    images: input.images,
    replaces: input.replaces,
    confirmed,
  });

/** Settles what is left without money moving. */
export const writeOffLoan = (db: Database, opId: string, loan: LoanRow) =>
  postTransaction(db, {
    opId,
    type: 'loan_write_off',
    date: toLocalDate(new Date()),
    lines: writeOffLines(loan.direction, loan.outstanding_minor, loan.id),
    loanId: loan.id,
  });

/** Refused while repayments exist, because they would be left without a loan. */
export const cancelLoan = (db: Database, opId: string, loan: LoanRow, confirmed?: Confirmed) =>
  deleteTransaction(db, opId, loan.disbursement_id!, confirmed);
