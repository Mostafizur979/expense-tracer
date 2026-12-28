import { randomUUID } from 'node:crypto';

import * as fc from 'fast-check';

import { addDays } from '@/domain/dates';
import { incomeLines } from '@/domain/ledger';
import { loanStatus } from '@/domain/loans';
import { minor } from '@/domain/money';

import type { Database } from '../database';
import { findIntegrityProblems } from '../integrity';
import { runQuery } from '../query';
import { balance, openTestDatabase, post, today } from '../testing/test-database';
import { allContacts, createContact, deleteContact, setContactArchived } from './contacts';
import { periodTotals } from './history';
import { cancelLoan, correctLoan, createLoan, loanById, type LoanRow, type NewLoan, recordRepayment, updateLoanTerms, writeOffLoan } from './loans';
import { deleteTransaction } from './transactions';

const m = minor;
const id = () => randomUUID();
const KARIM = { fullName: 'Karim', phone: '01712345678', email: '', address: '', notes: '' };
let db: Database;

beforeEach(async () => {
  db = await openTestDatabase();
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', m(10_000)), { date: addDays(today(), -30) });
});
afterEach(async () => {
  expect(await findIntegrityProblems(db)).toEqual([]);
  await db.close();
});

const loan = async (loanId: string) => (await runQuery(db, loanById(loanId)))[0];
async function lend(change: Partial<NewLoan> = {}): Promise<LoanRow> {
  const input: NewLoan = {
    direction: 'provided', contact: KARIM, amount: m(5_000), accountId: 'acc_cash', date: addDays(today(), -10), dueDate: addDays(today(), 20), note: '', ...change,
  };
  const result = await createLoan(db, id(), input);
  if (!result.ok) throw new Error(result.error.code);
  return loan(result.id);
}
const repay = (l: LoanRow, amount: number, extra = {}) =>
  recordRepayment(db, id(), l, { amount: m(amount), accountId: 'acc_cash', date: today(), note: '', ...extra });
const cash = () => balance(db, 'acc_cash');
const totals = async () => (await runQuery(db, periodTotals(addDays(today(), -60), today())))[0];

test('lending and collecting move cash and never count as income or expense', async () => {
  const l = await lend();
  expect(await cash()).toBe(5_000);
  await repay(l, 2_000);
  expect(await loan(l.id)).toMatchObject({ principal_minor: 5_000, outstanding_minor: 3_000 });
  await repay(l, 3_000);
  expect(await loan(l.id)).toMatchObject({ outstanding_minor: 0 });
  expect(await cash()).toBe(10_000);
  expect(await totals()).toEqual({ income: 10_000, expense: 0 });
});

test('borrowing works the other way round', async () => {
  const l = await lend({ direction: 'received' });
  expect(await cash()).toBe(15_000);
  await repay(l, 5_000);
  expect(await cash()).toBe(10_000);
  expect(await loan(l.id)).toMatchObject({ outstanding_minor: 0 });
});

test('a loan from before the app moves no money, its repayment does', async () => {
  const l = await lend({ accountId: null });
  expect(await cash()).toBe(10_000);
  expect(l).toMatchObject({ outstanding_minor: 5_000, account_id: null });
  await repay(l, 1_000);
  expect(await cash()).toBe(11_000);
});

test('refuses to repay too much, too early, or lend money that is not there', async () => {
  const l = await lend();
  expect(await repay(l, 5_001)).toEqual({ ok: false, error: { code: 'loan_overpaid' } });
  expect(await repay(l, 100, { date: addDays(today(), -11) })).toEqual({ ok: false, error: { code: 'before_loan' } });
  await expect(lend({ amount: m(5_001) })).rejects.toThrow('insufficient');
  expect(await db.all('SELECT count(*) AS n FROM loans')).toEqual([{ n: 1 }]);
});

test('corrections: amount not below what is repaid, terms freely, cancel only without repayments', async () => {
  const l = await lend();
  const paid = await repay(l, 2_000);
  const change = (amount: number, date = l.loan_date!) => correctLoan(db, id(), l, { amount: m(amount), accountId: 'acc_cash', date });
  expect(await change(1_999)).toEqual({ ok: false, error: { code: 'loan_overpaid' } });
  expect((await change(4_000)).ok).toBe(true);
  const now = await loan(l.id);
  expect(now).toMatchObject({ principal_minor: 4_000, outstanding_minor: 2_000 });
  expect(await cancelLoan(db, id(), now)).toEqual({ ok: false, error: { code: 'loan_has_repayments' } });
  await updateLoanTerms(db, id(), l.id, { dueDate: today(), note: 'soon' });
  expect(await loan(l.id)).toMatchObject({ due_date: today(), note: 'soon' });

  await deleteTransaction(db, id(), paid.ok ? paid.id : '');
  expect((await cancelLoan(db, id(), await loan(l.id))).ok).toBe(true);
  expect(await cash()).toBe(10_000);
  expect(loanStatus({ principal: 0, outstanding: (await loan(l.id)).outstanding_minor, dueDate: today() }, today())).toBe('cancelled');
});

test('writing off settles the rest: expense when I lent, income when I borrowed', async () => {
  const lent = await lend({ amount: m(1_000) });
  await repay(lent, 400);
  await writeOffLoan(db, id(), await loan(lent.id));
  const borrowed = await lend({ direction: 'received', amount: m(300) });
  await writeOffLoan(db, id(), borrowed);
  expect((await loan(lent.id)).outstanding_minor).toBe(0);
  expect((await loan(borrowed.id)).outstanding_minor).toBe(0);
  expect(await totals()).toEqual({ income: 10_300, expense: 600 });
});

test('one contact can lend and borrow; with loans it is archived, not deleted', async () => {
  const contact = (await createContact(db, id(), KARIM))!;
  await lend({ contact, amount: m(700) });
  await lend({ contact, direction: 'received', amount: m(200) });
  expect(await runQuery(db, allContacts)).toMatchObject([{ full_name: 'Karim', receivable: 700, payable: 200, loans: 2 }]);
  expect(await deleteContact(db, id(), contact)).toBe(false);
  await setContactArchived(db, id(), contact, true);
  const other = (await createContact(db, id(), { ...KARIM, fullName: 'Rahima' }))!;
  expect(await deleteContact(db, id(), other)).toBe(true);
});

test('outstanding is principal minus repayments after any sequence', async () => {
  const step = fc.record({ kind: fc.constantFrom('repay', 'delete', 'correct', 'writeOff'), amount: fc.integer({ min: 1, max: 6_000 }), pick: fc.nat(50) });
  await fc.assert(
    fc.asyncProperty(fc.constantFrom('received' as const, 'provided' as const), fc.array(step, { maxLength: 14 }), async (direction, steps) => {
      const l = await lend({ direction, accountId: null });
      for (const s of steps) {
        const now = await loan(l.id);
        const paid = await db.all<{ id: string }>("SELECT id FROM v_live_transactions WHERE loan_id = ? AND type <> 'loan_disbursement' ORDER BY id", [l.id]);
        if (s.kind === 'repay') await repay(l, s.amount, { confirmed: {} });
        else if (s.kind === 'delete' && paid.length) await deleteTransaction(db, id(), paid[s.pick % paid.length].id, { overdraft: true });
        else if (s.kind === 'correct') await correctLoan(db, id(), now, { amount: m(s.amount), accountId: null, date: l.loan_date! });
        else if (s.kind === 'writeOff' && now.outstanding_minor > 0) await writeOffLoan(db, id(), now);
      }
      const end = await loan(l.id);
      const back = await db.first<{ n: number }>(
        "SELECT ifnull(sum(abs(e.amount_minor)), 0) AS n FROM v_live_transactions t JOIN entries e ON e.transaction_id = t.id AND e.loan_id = t.loan_id WHERE t.loan_id = ? AND t.type <> 'loan_disbursement'",
        [l.id]
      );
      expect(end.outstanding_minor).toBe(end.principal_minor - back!.n);
      expect(end.outstanding_minor).toBeGreaterThanOrEqual(0);
    }),
    { numRuns: 40 }
  );
}, 60_000);
