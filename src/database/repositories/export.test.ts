import { expenseLines, incomeLines, transferLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import { addAccount, openTestDatabase, post } from '../testing/test-database';
import { recordsJson, transactionsCsv } from './export';
import { NO_FILTER } from './history';

const texts = { headers: ['Date', 'Type'], type: (t: string) => t, name: (n: string) => (n === 'Food' ? 'খাবার' : n) };

test('CSV has one row per transaction that counts, and follows the filter', async () => {
  const db = await openTestDatabase();
  const bank = await addAccount(db, 'bank');
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(500_000)), { note: 'বেতন' });
  const wrong = await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(1)));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(12_345)), { note: '=SUM(A1)', replaces: wrong.ok ? wrong.id : '' });
  await post(db, 'transfer', transferLines('acc_cash', bank, minor(10_000), minor(500)));
  const lines = (await transactionsCsv(db, NO_FILTER, texts)).trimEnd().split('\r\n');
  const rest = lines.slice(1).map((l) => l.split(',').slice(1).join(',')).sort();
  expect(rest).toEqual([
    "expense,Cash,,খাবার,,123.45,,,,'=SUM(A1)",
    'income,,Cash,Salary,,5000.00,,,,বেতন',
    'transfer,Cash,bank,Transfer Fees,,100.00,5.00,,,',
  ]);
  expect((await transactionsCsv(db, { ...NO_FILTER, type: 'income' }, texts)).trimEnd().split('\r\n')).toHaveLength(2);
  await db.close();
});

test('JSON holds every record, and nothing about sync or the device', async () => {
  const db = await openTestDatabase();
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(500_000)));
  const text = await recordsJson(db);
  const data = JSON.parse(text);
  expect(data.entries).toEqual([
    expect.objectContaining({ ledger_account_id: 'acc_cash', amount_minor: 500_000 }),
    expect.objectContaining({ ledger_account_id: 'cat_salary', amount_minor: -500_000 }),
  ]);
  expect(data.transactions).toHaveLength(1);
  expect(text).not.toMatch(/device_id|sync_state|op_id|local_path/);
  await db.close();
});
