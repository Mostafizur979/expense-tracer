import { randomUUID } from 'node:crypto';

import * as fc from 'fast-check';

import type { Database } from '@/database/database';
import { findIntegrityProblems } from '@/database/integrity';
import { runQuery } from '@/database/query';
import { setBudget } from '@/database/repositories/budgets';
import { allCategories, createCategory, deleteCategory, setCategoryArchived, updateCategory } from '@/database/repositories/ledger-accounts';
import { allLoans, createLoan, recordRepayment, updateLoanTerms } from '@/database/repositories/loans';
import { setDefaultAccount } from '@/database/repositories/settings';
import { annotateTransaction, deleteTransaction, type PostResult } from '@/database/repositories/transactions';
import { addAccount, openTestDatabase, post, today } from '@/database/testing/test-database';
import { addDays } from '@/domain/dates';
import { expenseLines, incomeLines, transferLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import { conflicts, keepMine } from './conflicts';
import { syncCycle } from './cycle';
import { createMemoryRemote, type Trouble } from './testing/memory-remote';

/**
 * Three devices change the same books at random, while requests fail or their replies get lost at any
 * point. Whatever happens, they must end up with the same books, complete and balanced.
 */
const DEVICES = 3;
const all = { overdraft: true, duplicate: true };
const id = () => randomUUID();

const KINDS = [
  'income', 'expense', 'transfer', 'edit', 'edit', 'delete', 'note', 'rename', 'newCategory', 'deleteCategory', 'archive',
  'lend', 'repay', 'terms', 'budget', 'budget', 'setting', 'keepMine', 'sync', 'sync', 'sync', 'sync',
] as const;
const step = fc.record({ device: fc.nat(DEVICES - 1), kind: fc.constantFrom(...KINDS), amount: fc.integer({ min: 1, max: 9_000 }), pick: fc.nat(1_000) });
const troubles = fc.array(fc.constantFrom<Trouble>('none', 'none', 'none', 'before', 'after'), { maxLength: 60 });

type Step = { kind: (typeof KINDS)[number]; amount: number; pick: number };

async function act(db: Database, s: Step): Promise<PostResult | void> {
  const amount = minor(s.amount);
  const choose = <T>(list: readonly T[]) => (list.length ? list[s.pick % list.length] : undefined);
  const live = () =>
    db.all<{ id: string; type: 'income' | 'expense' }>("SELECT id, type FROM v_live_transactions WHERE type IN ('income', 'expense') ORDER BY txn_date, created_at, id");
  const categories = async () => (await runQuery(db, allCategories)).filter((c) => !c.archived_at);
  const lines = async (type: 'income' | 'expense') =>
    (type === 'income' ? incomeLines : expenseLines)('acc_cash', choose((await categories()).filter((c) => c.class === type))!.id, amount);

  switch (s.kind) {
    case 'income':
    case 'expense':
      return post(db, s.kind, await lines(s.kind), { confirmed: all });
    case 'transfer': {
      const other = choose(await db.all<{ id: string }>("SELECT id FROM ledger_accounts WHERE account_type = 'bank' ORDER BY id"));
      return other && post(db, 'transfer', transferLines('acc_cash', other.id, amount), { confirmed: all });
    }
    case 'edit': {
      const t = choose(await live());
      return t && post(db, t.type, await lines(t.type), { replaces: t.id, confirmed: all });
    }
    case 'delete': {
      const t = choose(await live());
      return t && deleteTransaction(db, id(), t.id, all);
    }
    case 'note': {
      const t = choose(await live());
      return t && annotateTransaction(db, id(), t.id, { note: `note ${s.amount}`, referenceNo: '' });
    }
    case 'rename': {
      const c = choose(await categories())!;
      return void (await updateCategory(db, id(), c.id, { name: `Name ${s.amount}`, icon: c.icon, color: s.pick % 2 ? 'red' : c.color }));
    }
    case 'newCategory':
      return createCategory(db, id(), { name: `New ${s.amount}`, class: 'expense', icon: 'other', color: 'teal' });
    case 'deleteCategory': {
      const c = choose((await categories()).filter((x) => !x.is_default));
      return c && void (await deleteCategory(db, id(), c.id));
    }
    case 'archive': {
      const c = choose((await categories()).filter((x) => !x.is_default));
      return c && void (await setCategoryArchived(db, id(), c.id, true));
    }
    case 'lend': {
      const contact = { fullName: `Person ${s.pick}`, phone: '01700000000', email: '', address: '', notes: '' };
      await createLoan(db, id(), {
        direction: s.pick % 2 ? 'provided' : 'received', contact, amount, accountId: null, date: today(), dueDate: addDays(today(), 5), note: '',
      });
      return;
    }
    case 'repay': {
      const loan = choose((await runQuery(db, allLoans)).filter((l) => l.outstanding_minor > 0));
      const part = loan && minor(Math.min(amount, loan.outstanding_minor));
      return loan && recordRepayment(db, id(), loan, { amount: part!, accountId: 'acc_cash', date: today(), note: '' }, all);
    }
    case 'terms': {
      const loan = choose(await runQuery(db, allLoans));
      return loan && void (await updateLoanTerms(db, id(), loan.id, { dueDate: addDays(today(), s.pick % 90), note: String(s.amount) }));
    }
    case 'budget':
      return void (await setBudget(db, id(), s.pick % 2 ? null : 'cat_food', amount, s.pick % 3 ? '2026-01' : '2026-02'));
    case 'setting':
      return void (await setDefaultAccount(db, id(), s.pick % 3 ? 'acc_cash' : null));
    case 'keepMine': {
      const question = choose((await runQuery(db, conflicts)).filter((c) => c.kind === 'superseded_edit'));
      return question && keepMine(db, id(), question, all);
    }
  }
}

/**
 * Everything that must be equal on all devices. op_id is left out: the device that made a record keeps the
 * operation that created it, while others see the one that last touched its document, such as a new note.
 */
async function snapshot(db: Database) {
  return {
    transactions: await db.all('SELECT id, type, txn_date, reverses_id, replaces_id, loan_id, note, reference_no, rev, created_at FROM transactions ORDER BY id'),
    entries: await db.all('SELECT * FROM entries ORDER BY transaction_id, line_no'),
    accounts: await db.all('SELECT * FROM ledger_accounts ORDER BY id'),
    contacts: await db.all('SELECT * FROM contacts ORDER BY id'),
    loans: await db.all('SELECT * FROM loans ORDER BY id'),
    budgets: await db.all('SELECT * FROM budgets ORDER BY id'),
    settings: await db.all('SELECT * FROM settings ORDER BY id'),
    profile: await db.all('SELECT * FROM user_profile'),
  };
}

async function run(steps: (Step & { device: number })[], trouble: Trouble[]) {
  const devices = await Promise.all(Array.from({ length: DEVICES }, () => openTestDatabase()));
  const server = createMemoryRemote();
  const sync = (db: Database) => syncCycle(db, server, undefined, 3);
  try {
    await addAccount(devices[0], 'bank', 100_000);
    const posted: { device: number; id: string }[] = [];
    const pending = [...trouble];
    server.trouble = () => pending.shift() ?? 'none';
    for (const s of steps) {
      if (s.kind === 'sync') await sync(devices[s.device]).catch(() => {});
      else {
        const result = await act(devices[s.device], s);
        if (result?.ok) posted.push({ device: s.device, id: result.id });
      }
    }

    server.trouble = () => 'none';
    for (let round = 0; round < 4; round++) for (const db of devices) await sync(db);

    const [first, ...others] = await Promise.all(devices.map(snapshot));
    for (const other of others) expect(other).toEqual(first);

    const known = new Set((first.transactions as { id: string }[]).map((t) => t.id));
    for (const [index, db] of devices.entries()) {
      expect(await findIntegrityProblems(db)).toEqual([]);
      expect(await db.all("SELECT * FROM outbox WHERE state <> 'done'")).toEqual([]);
      expect((await runQuery(db, conflicts)).filter((c) => c.kind === 'invalid_remote')).toEqual([]);
      // A record is missing only if this device gave way to a faster correction.
      const superseded = await db.all<{ payload: string }>("SELECT payload FROM outbox WHERE last_error = 'superseded'");
      for (const p of posted.filter((x) => x.device === index && !known.has(x.id))) {
        expect(superseded.some((o) => o.payload.includes(p.id))).toBe(true);
      }
    }
  } finally {
    for (const db of devices) await db.close();
  }
}

test('devices always end with the same books', async () => {
  await fc.assert(fc.asyncProperty(fc.array(step, { minLength: 5, maxLength: 45 }), troubles, run), { numRuns: Number(process.env.SIM_RUNS ?? 60) });
}, 300_000);
