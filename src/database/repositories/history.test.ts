import { randomUUID } from 'node:crypto';

import { addDays } from '@/domain/dates';
import { expenseLines, incomeLines, transferLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import type { Database } from '../database';
import { runQuery } from '../query';
import { addAccount, openTestDatabase, post, today } from '../testing/test-database';
import { type HistoryFilter, historyQuery, lastUsed, NO_FILTER, periodTotals, readHistory, versionsOf } from './history';
import { correctBalance } from './ledger-accounts';
import { deleteTransaction } from './transactions';

const m = minor;
let db: Database;
let bank: string;
let lunch: string;
const old = addDays(today(), -40);
const find = async (filter: Partial<HistoryFilter> = {}, limit = 50) =>
  (await runQuery(db, historyQuery({ ...NO_FILTER, ...filter }, limit))).map((r) => r.note ?? r.type);

beforeEach(async () => {
  db = await openTestDatabase();
  bank = await addAccount(db, 'bank');
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', m(100_000)), { note: 'pay', date: old });
  const made = await post(db, 'expense', expenseLines('acc_cash', 'cat_food', m(25_000)), { note: '100% lunch_deal' });
  lunch = made.ok ? made.id : '';
  await post(db, 'transfer', transferLines('acc_cash', bank, m(30_000), m(500)), { note: 'move' });
});
afterEach(() => db.close());

test('newest date first, limited', async () => {
  expect(await find()).toEqual(['move', '100% lunch_deal', 'pay']);
  expect(await find({}, 1)).toEqual(['move']);
});

test('filters work alone and together', async () => {
  expect(await find({ type: 'expense' })).toEqual(['100% lunch_deal']);
  expect(await find({ accountId: bank })).toEqual(['move']);
  expect(await find({ categoryId: 'cat_transfer_fees' })).toEqual(['move']);
  expect(await find({ to: old })).toEqual(['pay']);
  expect(await find({ from: today(), accountId: 'acc_cash', type: 'transfer' })).toEqual(['move']);
  expect(await find({ from: today(), type: 'income' })).toEqual([]);
});

test('search finds notes, names and amounts, and treats % and _ as text', async () => {
  expect(await find({ text: 'LUNCH' })).toEqual(['100% lunch_deal']);
  expect(await find({ text: 'salary' })).toEqual(['pay']);
  expect(await find({ text: '250' })).toEqual(['100% lunch_deal']);
  expect(await find({ text: '%' })).toEqual(['100% lunch_deal']);
  expect(await find({ text: 'h_d' })).toEqual(['100% lunch_deal']);
  expect(await find({ text: "'; DROP TABLE entries; --" })).toEqual([]);
});

test('corrections are hidden until asked for, and versions are linked', async () => {
  const fixed = await post(db, 'expense', expenseLines('acc_cash', 'cat_food', m(20_000)), { note: 'fixed', replaces: lunch });
  expect(await find({ type: 'expense' })).toEqual(['fixed']);
  expect((await find({ corrections: true })).sort()).toEqual(['100% lunch_deal', 'fixed', 'move', 'pay', 'reversal']);
  const versions = await runQuery(db, versionsOf(lunch));
  expect(versions.map((v) => [v.note, readHistory(v).status])).toEqual([['100% lunch_deal', 'corrected'], ['fixed', 'posted']]);
  expect(await runQuery(db, versionsOf(fixed.ok ? fixed.id : ''))).toEqual(versions);
});

test('period totals ignore transfers, corrections and deleted records', async () => {
  const totals = async (from = today()) => (await runQuery(db, periodTotals(from, today())))[0];
  expect(await totals()).toEqual({ income: 0, expense: 25_500 });
  expect(await totals(old)).toEqual({ income: 100_000, expense: 25_500 });
  await correctBalance(db, randomUUID(), 'acc_cash', m(1), '');
  await deleteTransaction(db, randomUUID(), lunch);
  expect(await totals()).toEqual({ income: 0, expense: 500 });
});

test('remembers what was used last', async () => {
  expect(await lastUsed(db, 'expense')).toEqual(['cat_food', 'acc_cash']);
  expect(await lastUsed(db, 'journal')).toEqual([]);
});
