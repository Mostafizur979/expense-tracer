import { randomUUID } from 'node:crypto';

import { addDays, localDate } from '@/domain/dates';
import { expenseLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import type { Database } from './database';
import { type Query, runQuery } from './query';
import { budgetsOf, setBudget } from './repositories/budgets';
import { transactionsCsv } from './repositories/export';
import { historyQuery, NO_FILTER, periodTotals } from './repositories/history';
import { allAccounts } from './repositories/ledger-accounts';
import { accountTotals, balanceChanges, cashFlow, categoryTotals, dailyTotals } from './repositories/reports';
import { openTestDatabase, post } from './testing/test-database';

/** Measures the queries behind the screens with many records. Run with PERF=1. A phone is several times slower. */
const COUNT = 50_000;
const run = process.env.PERF ? test : test.skip;

async function fill(db: Database) {
  const categories = ['cat_food', 'cat_rent', 'cat_shopping', 'cat_transportation'];
  await db.write(async (tx) => {
    for (let i = 0; i < COUNT; i++) {
      const id = randomUUID();
      const income = i % 10 === 0;
      const date = addDays(localDate('2026-12-28'), -Math.floor((i * 1825) / COUNT));
      await tx.run(
        "INSERT INTO transactions (id, type, txn_date, currency, device_id, op_id, created_at, updated_at) VALUES (?, ?, ?, 'BDT', 'd', 'o', ?, 0)",
        [id, income ? 'income' : 'expense', date, i]
      );
      const amount = 100 + (i % 9000);
      const [to, from] = income ? ['acc_cash', 'cat_salary'] : [categories[i % 4], 'acc_cash'];
      await tx.run('INSERT INTO entries VALUES (?, 0, ?, ?, NULL)', [id, to, income ? amount * 10 : amount]);
      await tx.run('INSERT INTO entries VALUES (?, 1, ?, ?, NULL)', [id, from, income ? -amount * 10 : -amount]);
      await tx.run('UPDATE transactions SET sealed = 1 WHERE id = ?', [id]);
    }
  });
}

run('the queries of every screen with 50,000 transactions', async () => {
  const db = await openTestDatabase();
  await fill(db);
  await setBudget(db, randomUUID(), null, minor(1_000_000), '2026-01');
  await setBudget(db, randomUUID(), 'cat_food', minor(500_000), '2026-01');
  const month = { from: localDate('2026-12-01'), to: localDate('2026-12-31') };
  const year = { from: localDate('2026-01-01'), to: localDate('2026-12-31') };
  const work: Record<string, () => Promise<unknown>> = {};
  const add = <T>(name: string, q: Query<T>) => (work[name] = () => runQuery(db, q));
  add('accounts with balances', allAccounts);
  add('history, first page', historyQuery(NO_FILTER, 50));
  add('month totals', periodTotals(month.from, month.to));
  add('budgets of a month', budgetsOf('2026-12'));
  add('six months by day', dailyTotals({ from: localDate('2026-07-01'), to: month.to }));
  for (const [name, range] of Object.entries({ month, year })) {
    add(`${name}: categories`, categoryTotals(range));
    add(`${name}: accounts`, accountTotals(range));
    add(`${name}: cash flow`, cashFlow(range));
    add(`${name}: balance changes`, balanceChanges(range.from));
  }
  work['post one expense'] = () => post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(1)), { confirmed: { overdraft: true, duplicate: true } });
  work['export all as CSV'] = () => transactionsCsv(db, NO_FILTER, { headers: [], type: (t) => t, name: (n) => n });

  const times: Record<string, number> = {};
  for (const [name, job] of Object.entries(work)) {
    const samples: number[] = [];
    for (let i = 0; i < (name.startsWith('export') ? 1 : 5); i++) {
      const start = performance.now();
      await job();
      samples.push(performance.now() - start);
    }
    times[name] = Math.round(samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)] * 10) / 10;
  }
  console.info(times);
  for (const [name, ms] of Object.entries(times)) if (!name.startsWith('export')) expect([name, ms < 500]).toEqual([name, true]);
  await db.close();
}, 120_000);
