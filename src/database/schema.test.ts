import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { migrate } from './migrate';
import { USER_MIGRATIONS } from './migrations';
import { initial } from './migrations/001-initial';
import { settings } from './migrations/002-settings';
import { openNodeConnection } from './testing/node-connection';

/** The database refuses bad records even if the code above it is wrong. Scenarios from the Phase 1 design. */
let c: ReturnType<typeof openNodeConnection>;

async function post(id: string, type: string, lines: [account: string, amount: number, loan?: string][], extra: Record<string, string> = {}) {
  const row: Record<string, string | number> = {
    id, type, txn_date: '2026-12-28', currency: 'BDT', device_id: 'd', op_id: 'o', created_at: 0, updated_at: 0, ...extra,
  };
  const columns = Object.keys(row);
  await c.run(`INSERT INTO transactions (${columns}) VALUES (${columns.map(() => '?')})`, Object.values(row));
  for (const [i, [account, amount, loan]] of lines.entries()) {
    await c.run('INSERT INTO entries VALUES (?, ?, ?, ?, ?)', [id, i, account, amount, loan ?? null]);
  }
  await c.run('UPDATE transactions SET sealed = 1 WHERE id = ?', [id]);
}

beforeEach(async () => {
  c = openNodeConnection();
  await migrate(c, USER_MIGRATIONS);
  const accounts: [string, string, string, string | null][] = [
    ['sys_opening_equity', 'system', 'equity', null], ['sys_loans_receivable', 'system', 'asset', null],
    ['cash', 'account', 'asset', 'cash'], ['food', 'category', 'expense', null],
  ];
  for (const [id, kind, ledgerClass, type] of accounts) {
    await c.run(
      `INSERT INTO ledger_accounts (id, kind, class, name, currency, account_type, overdraft_policy, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'BDT', ?, ?, 0, 0)`,
      [id, kind, ledgerClass, id, type, type && 'block']
    );
  }
  await c.exec(`INSERT INTO contacts (id, full_name, created_at, updated_at) VALUES ('p', 'Karim', 0, 0);
    INSERT INTO loans (id, direction, contact_id, due_date, created_at, updated_at) VALUES ('L', 'provided', 'p', '2027-01-10', 0, 0);`);
  await post('exp', 'expense', [['food', 2500], ['cash', -2500]]);
});
afterEach(() => c.close());

test('the migration is the documented schema', () => {
  const doc = readFileSync(join(process.cwd(), 'docs/DATABASE_DESIGN.md'), 'utf8').replace(/\r/g, '').split('## 4. Firestore')[0];
  const sql = [...doc.matchAll(/```sql\n([\s\S]*?)```/g)].map((match) => match[1].trim()).join('\n\n');
  expect(initial.replace(/\r/g, '').trim()).toBe(sql);
  expect(settings.replace(/\r/g, '').trim()).toBe(/```sql migration-2\n([\s\S]*?)```/.exec(doc)![1].trim());
});

const refused: [string, RegExp, () => Promise<unknown>][] = [
  ['an unbalanced transaction', /does not balance/, () => post('x', 'expense', [['food', 100], ['cash', -99]])],
  ['a single line', /at least two/, () => post('x', 'expense', [['food', 100]])],
  ['a fraction of a paisa', /REAL value/, () => post('x', 'expense', [['food', 1.5], ['cash', -1.5]])],
  ['an unknown account', /FOREIGN KEY/, () => post('x', 'expense', [['nope', 5], ['cash', -5]])],
  ['a line added later', /sealed/, () => c.run("INSERT INTO entries VALUES ('exp', 2, 'food', 1, NULL)")],
  ['changing a line', /immutable/, () => c.run("UPDATE entries SET amount_minor = 1 WHERE transaction_id = 'exp'")],
  ['deleting a line', /immutable/, () => c.run("DELETE FROM entries WHERE transaction_id = 'exp'")],
  ['changing the date', /immutable/, () => c.run("UPDATE transactions SET txn_date = '2026-01-01' WHERE id = 'exp'")],
  ['deleting a transaction', /cannot be deleted/, () => c.run("DELETE FROM transactions WHERE id = 'exp'")],
  ['opening it again', /immutable/, () => c.run("UPDATE transactions SET sealed = 0 WHERE id = 'exp'")],
  ['a voucher without a number', /CHECK/, () => post('x', 'journal', [['food', 5], ['cash', -5]])],
  ['a loan line without its loan', /loan_id is required/, () => post('x', 'loan_disbursement', [['sys_loans_receivable', 5], ['cash', -5]], { loan_id: 'L' })],
  ['an inexact reversal', /negate/, () => post('x', 'reversal', [['food', -1], ['cash', 1]], { reverses_id: 'exp' })],
  ['changing the class of a category', /immutable/, () => c.run("UPDATE ledger_accounts SET class = 'income' WHERE id = 'food'")],
];
test.each(refused)('refuses %s', async (_, message, attempt) => {
  await expect(attempt()).rejects.toThrow(message);
});

test('a transaction is reversed once, and a reversal never', async () => {
  await post('rev_exp', 'reversal', [['food', -2500], ['cash', 2500]], { reverses_id: 'exp' });
  await expect(post('again', 'reversal', [['food', -2500], ['cash', 2500]], { reverses_id: 'exp' })).rejects.toThrow(/UNIQUE/);
  await expect(post('back', 'reversal', [['food', 2500], ['cash', -2500]], { reverses_id: 'rev_exp' })).rejects.toThrow(/cannot be reversed/);
});

test('loan principal and outstanding come from the ledger', async () => {
  await post('give', 'loan_disbursement', [['sys_loans_receivable', 50000, 'L'], ['cash', -50000]], { loan_id: 'L' });
  await post('back', 'loan_repayment', [['cash', 20000], ['sys_loans_receivable', -20000, 'L']], { loan_id: 'L' });
  expect(await c.all('SELECT principal_minor, outstanding_minor FROM v_loans')).toEqual([{ principal_minor: 50000, outstanding_minor: 30000 }]);
});

test('only a transaction rejected by the server can be removed', async () => {
  await c.run("UPDATE transactions SET sync_state = 'rejected' WHERE id = 'exp'");
  await c.run("DELETE FROM transactions WHERE id = 'exp'");
  expect(await c.all('SELECT * FROM entries')).toEqual([]);
});
