import { randomUUID } from 'node:crypto';

import type { Database } from '@/database/database';
import { findIntegrityProblems } from '@/database/integrity';
import { runQuery } from '@/database/query';
import { createCategory, deleteCategory, updateCategory } from '@/database/repositories/ledger-accounts';
import { createLoan, recordRepayment } from '@/database/repositories/loans';
import { annotateTransaction, deleteTransaction } from '@/database/repositories/transactions';
import { addAccount, balance, openTestDatabase, post, today } from '@/database/testing/test-database';
import { expenseLines, incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import { anomalies } from './anomalies';
import { conflicts, dismissConflict, keepMine } from './conflicts';
import { setBudget } from '@/database/repositories/budgets';
import { baseCurrency, changeCurrency } from '@/database/repositories/settings';

import { syncCycle } from './cycle';
import { retryBlocked } from './push';
import { HEAD, UpdateRequired } from './remote';
import { createMemoryRemote, type Trouble } from './testing/memory-remote';

const m = minor;
const id = () => randomUUID();
let phone: Database;
let tablet: Database;
let server: ReturnType<typeof createMemoryRemote>;

const sync = (db: Database) => syncCycle(db, server, undefined, 4);
const syncAll = async () => {
  for (const db of [phone, tablet, phone, tablet]) await sync(db);
};
/** The next requests meet these troubles, later ones none. */
const plan = (...troubles: Trouble[]) => (server.trouble = () => troubles.shift() ?? 'none');

beforeEach(async () => {
  [phone, tablet] = [await openTestDatabase(), await openTestDatabase()];
  server = createMemoryRemote();
});
afterEach(async () => {
  for (const db of [phone, tablet]) {
    expect(await findIntegrityProblems(db)).toEqual([]);
    await db.close();
  }
});

const ledger = (db: Database) =>
  db.all(
    `SELECT t.id, t.type, t.txn_date, t.note, e.line_no, e.ledger_account_id, e.amount_minor
       FROM transactions t JOIN entries e ON e.transaction_id = t.id ORDER BY t.id, e.line_no`
  );
const income = async (db: Database, amount: number, extra = {}) => {
  const result = await post(db, 'income', incomeLines('acc_cash', 'cat_salary', m(amount)), extra);
  if (!result.ok) throw new Error(result.error.code);
  return result.id;
};
const cash = async () => [await balance(phone, 'acc_cash'), await balance(tablet, 'acc_cash')];
const open = async (db: Database) => (await runQuery(db, conflicts)).map((c) => c.kind);
const rename = (db: Database, name: string, color = 'green') => updateCategory(db, id(), 'cat_salary', { name, icon: 'salary', color });
const salary = (db: Database) => db.first('SELECT name, color FROM ledger_accounts WHERE id = ?', ['cat_salary']);

test('both devices set the same budget: one record, the later amount counts, and the other is shown', async () => {
  await setBudget(phone, id(), 'cat_food', m(1_000), '2026-01');
  await setBudget(tablet, id(), 'cat_food', m(2_000), '2026-01');
  await syncCycle(phone, server);
  await syncCycle(tablet, server);
  await syncCycle(phone, server);
  for (const db of [phone, tablet]) expect(await db.all('SELECT id, limit_minor, rev FROM budgets')).toEqual([{ id: 'bud_cat_food_2026-01', limit_minor: 2_000, rev: 2 }]);
  expect([await open(phone), await open(tablet)]).toEqual([[], ['field_overwritten']]);
});

test('the currency reaches a new device, and is fixed once something is recorded', async () => {
  expect(await changeCurrency(phone, id(), 'USD')).toBe(true);
  await syncCycle(phone, server);
  await syncCycle(tablet, server);
  expect(await baseCurrency(tablet)).toBe('USD');
  await income(tablet, 500);
  expect(await tablet.first('SELECT currency FROM transactions')).toEqual({ currency: 'USD' });
  expect(await changeCurrency(tablet, id(), 'EUR')).toBe(false);
  await expect(tablet.write((tx) => tx.run("UPDATE ledger_accounts SET currency = 'EUR'"))).rejects.toThrow(/currency/);
});

test('a record made on the phone appears on the tablet, with its account and correction', async () => {
  const bkash = await addAccount(phone, 'bkash', 5_000);
  const spent = await post(phone, 'expense', expenseLines(bkash, 'cat_food', m(300)));
  await post(phone, 'expense', expenseLines(bkash, 'cat_food', m(450)), { replaces: spent.ok ? spent.id : '' });
  await syncAll();
  expect(await ledger(tablet)).toEqual(await ledger(phone));
  expect(await balance(tablet, bkash)).toBe(4_550);
});

test('a lost reply does not post twice, wherever it happens', async () => {
  for (let lostAt = 0; lostAt < 24; lostAt++) {
    await income(phone, 100);
    plan(...Array<Trouble>(lostAt).fill('none'), 'after');
    await sync(phone).catch(() => {});
    plan();
  }
  await syncAll();
  expect(await cash()).toEqual([2_400, 2_400]);
  expect(await open(phone)).toEqual([]);
});

test('several edits made offline do not conflict with each other', async () => {
  for (const name of ['Wages', 'Pay', 'Monthly pay']) await rename(phone, name);
  await syncAll();
  expect(await salary(tablet)).toMatchObject({ name: 'Monthly pay' });
  expect(await open(phone)).toEqual([]);
});

test('changes to different fields are both kept; for the same field the later arrival wins and the other is shown', async () => {
  await syncAll();
  await rename(phone, 'Wages');
  await rename(tablet, 'Salary', 'red');
  await syncAll();
  expect(await salary(phone)).toEqual({ name: 'Wages', color: 'red' });
  expect(await salary(tablet)).toEqual(await salary(phone));
  expect([...(await open(phone)), ...(await open(tablet))]).toEqual([]);

  await rename(phone, 'From phone', 'red');
  await rename(tablet, 'From tablet', 'red');
  await syncAll();
  expect(await salary(phone)).toMatchObject({ name: 'From tablet' });
  expect(await salary(tablet)).toMatchObject({ name: 'From tablet' });
  expect(await runQuery(tablet, conflicts)).toMatchObject([{ kind: 'field_overwritten', mine: '{"name":"From tablet"}', theirs: '{"name":"From phone"}' }]);
});

describe('both devices correct the same record', () => {
  let original: string;
  const edit = (db: Database, amount: number, replaces = original) => income(db, amount, { replaces });
  beforeEach(async () => {
    original = await income(phone, 500);
    await syncAll();
  });

  test('the first to arrive counts, the other is offered back, and can still be used', async () => {
    await edit(tablet, 700);
    const mine = await edit(phone, 600);
    await edit(phone, 650, mine);
    await annotateTransaction(phone, id(), mine, { note: 'gone', referenceNo: '' });
    await sync(tablet);
    await syncAll();
    expect(await cash()).toEqual([700, 700]);
    expect(await ledger(phone)).toEqual(await ledger(tablet));
    expect(await open(tablet)).toEqual([]);

    const [question] = await runQuery(phone, conflicts);
    expect(question.kind).toBe('superseded_edit');
    expect((await keepMine(phone, id(), question)).ok).toBe(true);
    await syncAll();
    expect(await cash()).toEqual([650, 650]);
    expect(await open(phone)).toEqual([]);
  });

  test('both delete: no question', async () => {
    for (const db of [phone, tablet]) await deleteTransaction(db, id(), original, { overdraft: true });
    await syncAll();
    expect(await cash()).toEqual([0, 0]);
    expect([...(await open(phone)), ...(await open(tablet))]).toEqual([]);
  });

  test('delete against edit, in both orders', async () => {
    await edit(tablet, 700);
    await deleteTransaction(phone, id(), original, { overdraft: true });
    await sync(tablet);
    await syncAll();
    expect(await cash()).toEqual([700, 700]);
    const [question] = await runQuery(phone, conflicts);
    await keepMine(phone, id(), question, { overdraft: true });
    await syncAll();
    expect(await cash()).toEqual([0, 0]);

    const next = await income(phone, 300);
    await syncAll();
    await deleteTransaction(tablet, id(), next, { overdraft: true });
    await edit(phone, 350, next);
    await sync(tablet);
    await syncAll();
    expect(await cash()).toEqual([0, 0]);
    const [again] = await runQuery(phone, conflicts);
    await keepMine(phone, id(), again);
    await syncAll();
    expect(await cash()).toEqual([350, 350]);
  });

  test('keeping theirs closes the question', async () => {
    await edit(tablet, 700);
    await edit(phone, 600);
    await sync(tablet);
    await syncAll();
    const [question] = await runQuery(phone, conflicts);
    await dismissConflict(phone, question.id);
    expect(await open(phone)).toEqual([]);
    expect(await cash()).toEqual([700, 700]);
  });
});

test('a category deleted here and used there comes back as archived', async () => {
  await createCategory(phone, id(), { name: 'Books', class: 'expense', icon: 'other', color: 'red' });
  await syncAll();
  const books = (await phone.first<{ id: string }>("SELECT id FROM ledger_accounts WHERE name = 'Books'"))!.id;
  await income(tablet, 1_000);
  await post(tablet, 'expense', expenseLines('acc_cash', books, m(100)));
  expect(await deleteCategory(phone, id(), books)).toBe(true);
  await syncAll();
  await syncAll();
  for (const db of [phone, tablet]) {
    const row = await db.first<{ archived_at: number; deleted_at: number }>('SELECT archived_at, deleted_at FROM ledger_accounts WHERE id = ?', [books]);
    expect(row).toMatchObject({ archived_at: expect.any(Number), deleted_at: null });
  }
});

test('a correction arrives even when a newer note moved its original behind it', async () => {
  const first = await income(phone, 500);
  await syncAll();
  await income(phone, 600, { replaces: first });
  await sync(phone);
  await annotateTransaction(tablet, id(), first, { note: 'late note', referenceNo: '' });
  await syncAll();
  const third = await openTestDatabase();
  await sync(third);
  expect(await ledger(third)).toEqual(await ledger(phone));
  expect(await balance(third, 'acc_cash')).toBe(600);
  expect(await open(third)).toEqual([]);
  await third.close();
});

test('two full repayments of one loan are both kept and flagged', async () => {
  await income(phone, 1_000);
  const contact = { fullName: 'Karim', phone: '01700000000', email: '', address: '', notes: '' };
  const made = await createLoan(phone, id(), { direction: 'provided', contact, amount: m(800), accountId: 'acc_cash', date: today(), dueDate: today(), note: '' });
  await syncAll();
  const loan = { id: made.ok ? made.id : '', direction: 'provided' } as const;
  for (const db of [phone, tablet]) await recordRepayment(db, id(), loan, { amount: m(800), accountId: 'acc_cash', date: today(), note: '' });
  await syncAll();
  for (const db of [phone, tablet]) {
    expect(await runQuery(db, anomalies)).toMatchObject([{ kind: 'overpaid_loan', entity_id: loan.id }]);
  }
  expect(await cash()).toEqual([1_800, 1_800]);
});

test('a damaged document is set aside and the rest arrives', async () => {
  const bad = await income(phone, 500);
  await income(phone, 200);
  await sync(phone);
  const doc = server.docs.get(`transactions/${bad}`)!;
  server.docs.set(`transactions/${bad}`, { ...doc, lines: [{ a: 'acc_cash', m: 500, l: null }, { a: 'cat_salary', m: -400, l: null }] });
  await sync(tablet);
  expect(await balance(tablet, 'acc_cash')).toBe(200);
  expect(await open(tablet)).toEqual(['invalid_remote']);
});

test('a refused operation holds back only what depends on it', async () => {
  await sync(phone);
  const bkash = await addAccount(phone, 'bkash', 0);
  await post(phone, 'income', incomeLines(bkash, 'cat_gift', m(50)));
  const other = await income(phone, 70);
  server.refuse = (path) => path === `ledgerAccounts/${bkash}`;
  await sync(phone);
  const states = () => phone.all("SELECT state, count(*) AS n FROM outbox WHERE state <> 'done' GROUP BY state ORDER BY state");
  expect(await states()).toEqual([{ state: 'blocked', n: 1 }, { state: 'pending', n: 1 }]);
  expect(server.docs.has(`transactions/${other}`)).toBe(true);
  server.refuse = () => false;
  await retryBlocked(phone);
  await syncAll();
  expect(await states()).toEqual([]);
  expect(await balance(tablet, bkash)).toBe(50);
});

test('data of a newer app stops the pull without harm', async () => {
  await sync(phone);
  server.docs.set(HEAD, { ...server.docs.get(HEAD), schemaVersion: 2 });
  await expect(sync(tablet)).rejects.toThrow(UpdateRequired);
});
