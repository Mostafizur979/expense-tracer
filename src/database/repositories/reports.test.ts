import { randomUUID } from 'node:crypto';

import { addDays, localDate } from '@/domain/dates';
import { adjustmentLines, expenseLines, incomeLines, transferLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import type { Database } from '../database';
import { runQuery } from '../query';
import { addAccount, openTestDatabase, post } from '../testing/test-database';
import { historyQuery, NO_FILTER, periodTotals, readHistory } from './history';
import { createLoan, loanById, recordRepayment } from './loans';
import { accountTotals, cashFlow, categoryTotals, dailyTotals, loanTotals } from './reports';
import { deleteTransaction } from './transactions';

const day = localDate;
const march = { from: day('2026-03-01'), to: day('2026-03-31') };
const all = { overdraft: true, duplicate: true };
let db: Database;
let bank: string;
let card: string;

/** A month with everything in it: 5,000.00 earned, 1,200.00 spent, the rest is neither. */
beforeEach(async () => {
  db = await openTestDatabase();
  bank = await addAccount(db, 'bank');
  card = await addAccount(db, 'credit_card');
  const on = (date: string, extra = {}) => ({ date: day(date), confirmed: all, ...extra });
  const id = (r: { ok: boolean; id?: string }) => r.id!;
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(500_000)), on('2026-03-01'));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(30_000)), on('2026-03-31'));
  const wrong = await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(99_000)), on('2026-03-05'));
  await post(db, 'expense', expenseLines(card, 'cat_shopping', minor(89_000)), on('2026-03-06', { replaces: id(wrong) }));
  await deleteTransaction(db, randomUUID(), id(await post(db, 'income', incomeLines('acc_cash', 'cat_gift', minor(7_000)), on('2026-03-07'))), all);
  await post(db, 'transfer', transferLines('acc_cash', bank, minor(100_000), minor(1_000)), on('2026-03-10'));
  await post(db, 'adjustment', adjustmentLines('acc_cash', 'asset', minor(-500)), on('2026-03-11'));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(11_111)), on('2026-02-28'));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(22_222)), on('2026-04-01'));
  const contact = { fullName: 'Karim', phone: '01700000000', email: '', address: '', notes: '' };
  const loan = await createLoan(db, randomUUID(), { direction: 'provided', contact, amount: minor(50_000), accountId: 'acc_cash', date: day('2026-03-12'), dueDate: addDays(march.to, 9), note: '' }, all);
  const [row] = await runQuery(db, loanById(loan.ok ? loan.id : ''));
  await recordRepayment(db, randomUUID(), row, { amount: minor(20_000), accountId: bank, date: day('2026-03-20'), note: '' }, all);
});
afterEach(() => db.close());

test('income and expense leave out transfers, loans, corrections and other months', async () => {
  expect(await runQuery(db, periodTotals(march.from, march.to))).toEqual([{ income: 500_000, expense: 120_000 }]);
  const days = await runQuery(db, dailyTotals(march));
  expect([days.reduce((n, d) => n + d.income, 0), days.reduce((n, d) => n + d.expense, 0)]).toEqual([500_000, 120_000]);
});

test('every category total is the sum of the transactions listed for it', async () => {
  const totals = await runQuery(db, categoryTotals(march));
  expect(totals.map((c) => [c.id, c.total])).toEqual([['cat_salary', 500_000], ['cat_shopping', 89_000], ['cat_food', 30_000], ['cat_transfer_fees', 1_000]]);
  for (const c of totals) {
    const rows = await runQuery(db, historyQuery({ ...NO_FILTER, ...march, categoryId: c.id }, 100));
    const listed = rows.flatMap((r) => readHistory(r).lines).filter((l) => l.accountId === c.id).reduce((n, l) => n + l.amount, 0);
    expect(Math.abs(listed)).toBe(c.total);
  }
});

test('cash flow explains the whole change of the available balance', async () => {
  const rows = await runQuery(db, cashFlow(march));
  expect(Object.fromEntries(rows.map((r) => [r.type, r.total]))).toEqual({
    income: 500_000, expense: -30_000, transfer: -1_000, adjustment: -500, loan_disbursement: -50_000, loan_repayment: 20_000,
  });
  const change = (await db.first<{ n: number }>(
    `SELECT sum(e.amount_minor) AS n FROM entries e JOIN transactions t ON t.id = e.transaction_id JOIN ledger_accounts a ON a.id = e.ledger_account_id
      WHERE a.include_in_total = 1 AND t.txn_date BETWEEN ? AND ?`, [march.from, march.to]))!.n;
  expect(rows.reduce((n, r) => n + r.total, 0)).toBe(change);
});

test('accounts and loans', async () => {
  const accounts = await runQuery(db, accountTotals(march));
  expect(Object.fromEntries(accounts.map((a) => [a.id, [a.money_in, a.money_out]]))).toEqual({
    acc_cash: [500_000, 181_500], [bank]: [120_000, 0], [card]: [0, 89_000],
  });
  expect(await runQuery(db, loanTotals(march))).toEqual([{ direction: 'provided', new_minor: 50_000, settled_minor: 20_000 }]);
});
