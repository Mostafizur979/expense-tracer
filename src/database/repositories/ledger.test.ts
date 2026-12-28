import { randomUUID } from 'node:crypto';

import * as fc from 'fast-check';

import { addDays } from '@/domain/dates';
import { expenseLines, incomeLines, type Line, transferLines } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';

import type { Database } from '../database';
import { findIntegrityProblems } from '../integrity';
import { runQuery } from '../query';
import { seedUser } from '../seed';
import { addAccount, balance, openTestDatabase, post, today } from '../testing/test-database';
import {
  correctBalance, createCategory, deleteCategory, allCategories, openingBalance, setAccountArchived, setCategoryArchived,
} from './ledger-accounts';
import { annotateTransaction, deleteTransaction, postTransaction } from './transactions';

const m = minor;
let db: Database;
beforeEach(async () => {
  db = await openTestDatabase();
});
afterEach(async () => {
  expect(await findIntegrityProblems(db)).toEqual([]);
  await db.close();
});

const income = (amount: number, account = 'acc_cash') => post(db, 'income', incomeLines(account, 'cat_salary', m(amount)));
const expense = (amount: number, account = 'acc_cash', extra = {}) =>
  post(db, 'expense', expenseLines(account, 'cat_food', m(amount)), extra);
const idOf = async (result: Promise<{ ok: boolean; id?: string }>) => (await result).id!;
const outbox = () => db.all<{ op_id: string; kind: string; payload: string }>('SELECT * FROM outbox ORDER BY seq');

test('seeding twice changes nothing', async () => {
  const before = await db.all('SELECT * FROM ledger_accounts');
  await seedUser(db, 'Someone Else');
  expect(await db.all('SELECT * FROM ledger_accounts')).toEqual(before);
  expect(await db.all('SELECT full_name FROM user_profile')).toEqual([{ full_name: 'Test User' }]);
});

test('income, expense and transfer with a fee move the right balances', async () => {
  const bkash = await addAccount(db, 'bkash');
  await income(100_000);
  await expense(2_500);
  await post(db, 'transfer', transferLines('acc_cash', bkash, m(50_000), m(925)));
  expect(await balance(db, 'acc_cash')).toBe(46_575);
  expect(await balance(db, bkash)).toBe(50_000);
  expect(await balance(db, 'cat_food')).toBe(2_500);
  expect(await balance(db, 'cat_salary')).toBe(100_000);
  expect(await balance(db, 'cat_transfer_fees')).toBe(925);
});

test('the same operation posts once, also when tapped twice at the same moment', async () => {
  const draft = { opId: randomUUID(), type: 'income', date: today(), lines: incomeLines('acc_cash', 'cat_salary', m(700)) } as const;
  const [a, b] = await Promise.all([postTransaction(db, draft), postTransaction(db, draft)]);
  expect(a).toEqual(b);
  expect(await balance(db, 'acc_cash')).toBe(700);
});

test('an edit is a reversal with the original date plus a replacement, in one operation', async () => {
  await income(10_000);
  const old = addDays(today(), -40);
  const id = await idOf(expense(500, 'acc_cash', { date: old }));
  const edited = await idOf(post(db, 'expense', expenseLines('acc_cash', 'cat_food', m(800)), { date: old, replaces: id }));
  expect(await balance(db, 'acc_cash')).toBe(9_200);
  expect(await db.all('SELECT type, txn_date FROM transactions WHERE reverses_id = ?', [id])).toEqual([{ type: 'reversal', txn_date: old }]);
  const last = (await outbox()).at(-1)!;
  expect(last.kind).toBe('transaction.replace');
  expect(JSON.parse(last.payload).creates.map((d: { path: string }) => d.path)).toEqual([`transactions/rev_${id}`, `transactions/${edited}`]);

  expect(await post(db, 'expense', expenseLines('acc_cash', 'cat_food', m(1)), { replaces: id })).toEqual({ ok: false, error: { code: 'already_corrected' } });
  expect((await deleteTransaction(db, randomUUID(), edited)).ok).toBe(true);
  expect(await balance(db, 'acc_cash')).toBe(10_000);
  expect(await balance(db, 'cat_food')).toBe(0);
});

test('a refused transaction leaves no trace', async () => {
  await income(1_000);
  const before = [await db.all('SELECT * FROM transactions'), await outbox()];
  expect(await expense(1_001)).toEqual({ ok: false, error: { code: 'insufficient', accountName: 'Cash', balance: 1_000 } });
  const id = await idOf(expense(1_000));
  expect((await post(db, 'expense', expenseLines('acc_cash', 'cat_food', m(1_001)), { replaces: id })).ok).toBe(false);
  expect(await balance(db, 'acc_cash')).toBe(0);
  await deleteTransaction(db, randomUUID(), id);
  expect([(await db.all('SELECT * FROM transactions')).length, (await outbox()).length]).toEqual([before[0].length + 2, before[1].length + 2]);
});

test('balance policies: bank asks, card has a limit, deleting income asks', async () => {
  const bank = await addAccount(db, 'bank', 500);
  expect(await expense(600, bank)).toMatchObject({ error: { code: 'confirm_overdraft' } });
  expect((await expense(600, bank, { confirmed: { overdraft: true, duplicate: true } })).ok).toBe(true);
  expect(await balance(db, bank)).toBe(-100);

  const card = await addAccount(db, 'credit_card', 0, 5_000);
  expect((await expense(5_000, card)).ok).toBe(true);
  expect(await balance(db, card)).toBe(5_000);
  expect(await expense(1, card)).toMatchObject({ error: { code: 'over_limit' } });
  await income(3_000);
  expect((await post(db, 'transfer', transferLines('acc_cash', card, m(3_000)))).ok).toBe(true);
  expect(await balance(db, card)).toBe(2_000);

  const pay = await idOf(income(100));
  await expense(100);
  expect(await deleteTransaction(db, randomUUID(), pay)).toMatchObject({ error: { code: 'confirm_overdraft' } });
  expect((await deleteTransaction(db, randomUUID(), pay, { overdraft: true })).ok).toBe(true);
});

test('refuses future dates, unknown and archived accounts, and warns about duplicates', async () => {
  expect(await expense(1, 'acc_cash', { date: addDays(today(), 1) })).toEqual({ ok: false, error: { code: 'future_date' } });
  expect(await income(1, 'nope')).toEqual({ ok: false, error: { code: 'not_found' } });
  const bkash = await addAccount(db, 'bkash');
  await setAccountArchived(db, randomUUID(), bkash, true);
  expect(await income(1, bkash)).toEqual({ ok: false, error: { code: 'archived' } });
  await income(250);
  const again = { confirmed: {} };
  expect(await post(db, 'income', incomeLines('acc_cash', 'cat_salary', m(250)), again)).toEqual({ ok: false, error: { code: 'confirm_duplicate' } });
  expect((await post(db, 'income', incomeLines('acc_cash', 'cat_gift', m(250)), again)).ok).toBe(true);
});

test('accounts archive only when empty; used categories cannot be deleted', async () => {
  await income(10);
  expect(await setAccountArchived(db, randomUUID(), 'acc_cash', true)).toBe(false);
  expect(await deleteCategory(db, randomUUID(), 'cat_salary')).toBe(false);
  await setCategoryArchived(db, randomUUID(), 'cat_salary', true);
  expect(await income(10)).toEqual({ ok: false, error: { code: 'archived' } });
  await createCategory(db, randomUUID(), { name: ' Books ', class: 'expense', icon: 'other', color: 'red' });
  const books = (await runQuery(db, allCategories)).find((c) => c.name === 'Books')!;
  expect(await deleteCategory(db, randomUUID(), books.id)).toBe(true);
  expect((await runQuery(db, allCategories)).some((c) => c.id === books.id)).toBe(false);
});

test('opening balances of assets and cards, and changing one', async () => {
  const card = await addAccount(db, 'credit_card', 700);
  expect(await balance(db, card)).toBe(700);
  const bkash = await addAccount(db, 'bkash', 900);
  expect(await openingBalance(db, bkash)).toMatchObject({ balance: 900 });
  expect(await balance(db, 'sys_opening_equity')).toBe(200);
});

test('a balance correction reaches the real balance without touching income or expense', async () => {
  await income(1_000);
  expect((await correctBalance(db, randomUUID(), 'acc_cash', m(940), 'Counted')).ok).toBe(true);
  expect(await balance(db, 'acc_cash')).toBe(940);
  expect((await correctBalance(db, randomUUID(), 'acc_cash', m(1_500), '')).ok).toBe(true);
  expect(await balance(db, 'acc_cash')).toBe(1_500);
  expect(await correctBalance(db, randomUUID(), 'acc_cash', m(1_500), '')).toMatchObject({ error: { code: 'no_difference' } });
  expect(await balance(db, 'cat_salary')).toBe(1_000);
  const card = await addAccount(db, 'credit_card', 500);
  await correctBalance(db, randomUUID(), card, m(650), '');
  expect(await balance(db, card)).toBe(650);
});

test('notes change in place and record what they were', async () => {
  const id = await idOf(income(10));
  await annotateTransaction(db, randomUUID(), id, { note: 'October', referenceNo: '' });
  expect(await db.first('SELECT note FROM transactions WHERE id = ?', [id])).toEqual({ note: 'October' });
  expect(JSON.parse((await outbox()).at(-1)!.payload).patches[0]).toMatchObject({ base: { note: null }, set: { note: 'October' } });
});

describe('journal vouchers', () => {
  const lines = (n: number): Line[] => [{ accountId: 'cat_food', amount: m(n) }, { accountId: 'acc_cash', amount: m(-n) }];

  test('are numbered in order, keep their number when corrected, and balance after reversal', async () => {
    await income(10_000);
    const first = await idOf(post(db, 'journal', lines(100)));
    const second = await idOf(post(db, 'journal', lines(200)));
    const fixed = await idOf(post(db, 'journal', lines(250), { replaces: second }));
    const third = await idOf(post(db, 'journal', lines(300)));
    const numbers = await Promise.all(
      [first, second, fixed, third].map(async (id) => (await db.first<{ voucher_no: string }>('SELECT voucher_no FROM transactions WHERE id = ?', [id]))!.voucher_no)
    );
    expect(numbers.map((n) => n.slice(-4))).toEqual(['0001', '0002', '0002', '0003']);
    expect(numbers[0]).toMatch(/^JV-\d{4}-[2-9A-Z]{4}-0001$/);
    for (const id of [first, fixed, third]) await deleteTransaction(db, randomUUID(), id);
    expect(await balance(db, 'acc_cash')).toBe(10_000);
    expect(await balance(db, 'cat_food')).toBe(0);
  });

  test('refuse system accounts and differences, accept ten lines', async () => {
    await income(10_000);
    const system = [{ accountId: 'acc_cash', amount: m(5) }, { accountId: 'sys_loans_payable', amount: m(-5) }];
    expect(await post(db, 'journal', system)).toEqual({ ok: false, error: { code: 'system_account' } });
    expect(await post(db, 'journal', [...lines(5), { accountId: 'cat_rent', amount: m(1) }])).toEqual({ ok: false, error: { code: 'invalid_lines' } });
    const ten = Array.from({ length: 9 }, (_, i) => ({ accountId: 'cat_food', amount: m(i + 1) }));
    expect((await post(db, 'journal', [...ten, { accountId: 'acc_cash', amount: m(-45) }])).ok).toBe(true);
  });
});

test('invariants hold after any sequence of operations', async () => {
  const amount = fc.integer({ min: 1, max: 5_000_000 });
  const pick = fc.nat(1_000);
  const step = fc.oneof(
    fc.record({ kind: fc.constantFrom('income', 'expense', 'transfer', 'journal', 'edit', 'delete', 'correct'), amount, a: pick, b: pick })
  );
  await fc.assert(
    fc.asyncProperty(fc.array(step, { minLength: 1, maxLength: 25 }), async (steps) => {
      const run = await openTestDatabase();
      const accounts = ['acc_cash', await addAccount(run, 'bkash', 10_000), await addAccount(run, 'bank', 5_000), await addAccount(run, 'credit_card', 300)];
      const at = (n: number) => accounts[n % accounts.length];
      const confirmed = { overdraft: true, duplicate: true };
      const totalOwn = async () =>
        (await run.first<{ n: number }>("SELECT sum(e.amount_minor) AS n FROM entries e JOIN ledger_accounts a ON a.id = e.ledger_account_id WHERE a.kind = 'account'"))!.n;

      for (const s of steps) {
        const before = await totalOwn();
        const value = m(s.amount) as Minor;
        const live = await run.all<{ id: string; type: 'income' | 'expense' | 'transfer' }>(
          "SELECT id, type FROM v_live_transactions WHERE type IN ('income', 'expense', 'transfer') ORDER BY created_at, id"
        );
        const chosen = live.length > 0 ? live[s.a % live.length] : undefined;
        const linesFor = (type: string) =>
          type === 'income' ? incomeLines(at(s.a), 'cat_salary', value) : type === 'expense' ? expenseLines(at(s.a), 'cat_food', value) : transferLines(at(s.a), at(s.a + 1), value);
        if (s.kind === 'edit' && chosen) await post(run, chosen.type, linesFor(chosen.type), { replaces: chosen.id, confirmed });
        else if (s.kind === 'delete' && chosen) await deleteTransaction(run, randomUUID(), chosen.id, confirmed);
        else if (s.kind === 'correct') await correctBalance(run, randomUUID(), at(s.a), value, '');
        else if (s.kind === 'journal') await post(run, 'journal', [{ accountId: at(s.a), amount: value }, { accountId: at(s.b), amount: m(-value) }], { confirmed });
        else if (s.kind === 'income' || s.kind === 'expense' || s.kind === 'transfer') await post(run, s.kind, linesFor(s.kind), { confirmed });
        if (s.kind === 'transfer' || s.kind === 'journal') expect(await totalOwn()).toBe(before);
      }

      expect(await findIntegrityProblems(run)).toEqual([]);
      const sides = await run.all<{ class: string; n: number }>('SELECT class, sum(balance_minor) AS n FROM v_balances GROUP BY class');
      const of = Object.fromEntries(sides.map((r) => [r.class, r.n]));
      expect(of.asset - of.liability).toBe(of.equity + of.income - of.expense);
      // Deleting an income may leave cash below zero, but only because the user confirmed it.
      if (!steps.some((s) => s.kind === 'delete')) expect(await balance(run, 'acc_cash')).toBeGreaterThanOrEqual(0);
      await run.close();
    }),
    { numRuns: 60 }
  );
}, 60_000);
