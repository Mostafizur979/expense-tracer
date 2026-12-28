import { randomUUID } from 'node:crypto';

import { budgetStep, crossedStep, percentUsed } from '@/domain/budgets';
import { localDate } from '@/domain/dates';
import { expenseLines, incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import type { Database } from '../database';
import { runQuery } from '../query';
import { openTestDatabase, post } from '../testing/test-database';
import { budgetsOf, setBudget } from './budgets';

let db: Database;
beforeEach(async () => (db = await openTestDatabase()));
afterEach(() => db.close());
const all = async (month: string) => (await runQuery(db, budgetsOf(month))).map((b) => [b.category_id, b.limit_minor, b.spent_minor]);
const budget = (category: string | null, limit: number, month: string) => setBudget(db, randomUUID(), category, minor(limit), month);

test('a budget lasts until it is changed, and earlier months keep theirs', async () => {
  await budget('cat_food', 1000, '2026-01');
  await budget('cat_food', 2000, '2026-04');
  await budget('cat_food', 0, '2026-06');
  const limits = await Promise.all(['2025-12', '2026-01', '2026-03', '2026-04', '2026-05', '2026-06'].map(all));
  expect(limits.map((rows) => rows[0]?.[1])).toEqual([undefined, 1000, 1000, 2000, 2000, undefined]);
});

test('counts the expenses of the month, without income and corrected records', async () => {
  const day = (date: string) => ({ date: localDate(date), confirmed: { overdraft: true, duplicate: true } });
  await budget(null, 10_000, '2026-02');
  await budget('cat_food', 1000, '2026-02');
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(90_000)), day('2026-01-01'));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(700)), day('2026-01-31'));
  const wrong = await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(900)), day('2026-02-01'));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(300)), { ...day('2026-02-28'), replaces: wrong.ok ? wrong.id : '' });
  await post(db, 'expense', expenseLines('acc_cash', 'cat_rent', minor(5000)), day('2026-02-10'));
  expect(await all('2026-02')).toEqual([[null, 10_000, 5300], ['cat_food', 1000, 300]]);
});

test('setting the same month twice changes the one budget', async () => {
  await budget('cat_food', 1000, '2026-02');
  await budget('cat_food', 1500, '2026-02');
  expect(await db.all('SELECT id, limit_minor FROM budgets')).toEqual([{ id: 'bud_cat_food_2026-02', limit_minor: 1500 }]);
});

test('an alert comes once per step, at exactly 80 and 100 percent', () => {
  expect([799, 800, 999, 1000].map((spent) => budgetStep({ limit: 1000, spent }))).toEqual([null, 80, 80, 100]);
  expect([crossedStep(1000, 0, 800), crossedStep(1000, 800, 900), crossedStep(1000, 900, 1000), crossedStep(1000, 0, 2000)]).toEqual([80, null, 100, 100]);
  expect(crossedStep(0, 0, 500)).toBeNull();
  expect(percentUsed({ limit: 3, spent: 2 })).toBe(66);
});
