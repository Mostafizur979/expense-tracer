import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, type Firestore, getDoc, getDocs, runTransaction, setDoc, updateDoc } from 'firebase/firestore';

import { setBudget } from '@/database/repositories/budgets';
import { changeCurrency } from '@/database/repositories/settings';
import { addAccount, balance, openTestDatabase, post } from '@/database/testing/test-database';
import { incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';
import { createFirestoreRemote } from '@/services/synchronization/firestore-remote';
import { eraseRecords } from '@/services/synchronization/deletion';
import { createFirestoreEraser } from '@/services/synchronization/firestore-eraser';
import { syncCycle } from '@/services/synchronization/cycle';

/** The real rules on the Firestore emulator. Needs a JDK. Run with npm run test:rules. */
let env: RulesTestEnvironment;
let alice: Firestore;
let bob: Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-expense', firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8') } });
});
beforeEach(async () => {
  await env.clearFirestore();
  alice = env.authenticatedContext('alice').firestore() as unknown as Firestore;
  bob = env.authenticatedContext('bob').firestore() as unknown as Firestore;
});
afterAll(() => env.cleanup());

const at = (db: Firestore, path: string, user = 'alice') => doc(db, `users/${user}/${path}`);
const lines = [{ a: 'acc_cash', m: 100, l: null }, { a: 'cat_salary', m: -100, l: null }];

/** Writes a transaction the way the app does, with changes to try out. */
async function write(id: string, change: Record<string, unknown> = {}, step = 1) {
  await runTransaction(alice, async (tx) => {
    const seq = ((await tx.get(at(alice, 'meta/sync'))).data()!.seq as number) + step;
    const opId = randomUUID();
    tx.set(at(alice, `transactions/${id}`), { id, type: 'income', txnDate: '2026-12-28', lines, rev: 1, seq, opId, ...change });
    tx.set(at(alice, `ops/${opId}`), { opId, seq });
    tx.set(at(alice, 'meta/sync'), { seq });
  });
}

describe('rules', () => {
  beforeEach(() => setDoc(at(alice, 'meta/sync'), { seq: 0 }));

  test('only the owner can read or write', async () => {
    await assertSucceeds(write('t1'));
    await assertSucceeds(getDoc(at(alice, 'transactions/t1')));
    await assertFails(getDoc(at(bob, 'transactions/t1')));
    await assertFails(setDoc(at(bob, 'meta/sync'), { seq: 0 }));
    const nobody = env.unauthenticatedContext().firestore() as unknown as Firestore;
    await assertFails(getDoc(at(nobody, 'transactions/t1')));
  });

  test('transactions must balance, and never change or disappear', async () => {
    await assertFails(write('bad', { lines: [lines[0], { ...lines[1], m: -99 }] }));
    await assertFails(write('one', { lines: [lines[0]] }));
    await assertSucceeds(write('t1'));
    await assertFails(write('t1', { rev: 2, lines: lines.map((l) => ({ ...l, m: l.m * 2 })) }));
    await assertFails(write('t1', { rev: 2, txnDate: '2026-12-01' }));
    await assertFails(deleteDoc(at(alice, 'transactions/t1')));
  });

  test('a reversal has one fixed ID and is created once', async () => {
    await write('t1');
    const reversal = { type: 'reversal', reversesId: 't1', lines: lines.map((l) => ({ ...l, m: -l.m })) };
    await assertFails(write('other', reversal));
    await assertSucceeds(write('rev_t1', reversal));
    await assertFails(write('rev_t1', { ...reversal, rev: 2, reversesId: 't1', txnDate: '2026-01-01' }));
  });

  test('the sequence moves by one and cannot be skipped', async () => {
    await assertFails(write('t1', {}, 2));
    await assertFails(updateDoc(at(alice, 'meta/sync'), { seq: 5 }));
    await assertFails(setDoc(at(alice, 'transactions/t2'), { id: 't2', type: 'income', lines, rev: 1, seq: 0, opId: 'x' }));
  });
});

test('records with impossible values are refused', async () => {
  await setDoc(at(alice, 'meta/sync'), { seq: 0 });
  const contact = (change: object) =>
    runTransaction(alice, async (tx) => {
      const seq = ((await tx.get(at(alice, 'meta/sync'))).data()!.seq as number) + 1;
      const opId = randomUUID();
      tx.set(at(alice, 'contacts/c'), { id: 'c', fullName: 'Karim', rev: 1, seq, opId, ...change });
      tx.set(at(alice, `ops/${opId}`), { opId, seq });
      tx.set(at(alice, 'meta/sync'), { seq });
    });
  await assertFails(contact({ fullName: 'x'.repeat(101) }));
  await assertFails(contact({ id: 'other' }));
  await assertFails(contact({ rev: 7 }));
  await assertSucceeds(contact({}));
});

test('budgets and settings are checked, and unknown ones refused', async () => {
  await setDoc(at(alice, 'meta/sync'), { seq: 0 });
  const put = (path: string, data: object) =>
    runTransaction(alice, async (tx) => {
      const seq = ((await tx.get(at(alice, 'meta/sync'))).data()!.seq as number) + 1;
      const opId = randomUUID();
      tx.set(at(alice, path), { rev: 1, seq, opId, ...data });
      tx.set(at(alice, `ops/${opId}`), { opId, seq });
      tx.set(at(alice, 'meta/sync'), { seq });
    });
  const budget = { id: 'bud_cat_food_2026-01', categoryId: 'cat_food', effectiveMonth: '2026-01', limitMinor: 100 };
  await assertSucceeds(put('budgets/bud_cat_food_2026-01', budget));
  await assertSucceeds(put('budgets/bud_all_2026-01', { id: 'bud_all_2026-01', effectiveMonth: '2026-01', limitMinor: 0 }));
  await assertFails(put('budgets/bud_cat_food_2026-02', { ...budget, id: 'bud_cat_food_2026-02' }));
  await assertFails(put('budgets/bud_cat_rent_2026-01', { ...budget, id: 'bud_cat_rent_2026-01', categoryId: 'cat_rent', limitMinor: -1 }));
  await assertSucceeds(put('settings/default_account', { id: 'default_account', value: 'acc_cash' }));
  await assertFails(put('settings/admin', { id: 'admin', value: 'yes' }));
});

test('records can be deleted only while the account is being deleted, and then completely', async () => {
  const phone = await openTestDatabase();
  await post(phone, 'income', incomeLines('acc_cash', 'cat_salary', minor(700)));
  await changeCurrency(phone, randomUUID(), 'USD');
  await setBudget(phone, randomUUID(), null, minor(100), '2026-01');
  await syncCycle(phone, createFirestoreRemote(alice, 'alice'));
  await assertFails(deleteDoc(at(alice, 'ledgerAccounts/acc_cash')));
  await assertFails(deleteDoc(at(alice, 'meta/sync')));
  await eraseRecords(createFirestoreEraser(alice, null, 'alice'));
  for (const name of ['transactions', 'ledgerAccounts', 'budgets', 'profile', 'settings', 'ops']) {
    expect((await getDocs(collection(alice, `users/alice/${name}`))).size).toBe(0);
  }
  // Nobody may list this one, so look past the rules.
  await assertFails(getDocs(collection(alice, 'users/alice/meta')));
  await env.withSecurityRulesDisabled(async (admin) => {
    expect((await getDocs(collection(admin.firestore() as unknown as Firestore, 'users/alice/meta'))).size).toBe(0);
  });
  await phone.close();
});

test('the currency chosen before the first record passes the rules', async () => {
  const phone = await openTestDatabase();
  const remote = createFirestoreRemote(alice, 'alice');
  await syncCycle(phone, remote);
  expect(await changeCurrency(phone, randomUUID(), 'USD')).toBe(true);
  await syncCycle(phone, remote);
  expect((await getDoc(at(alice, 'ledgerAccounts/acc_cash'))).data()!.currency).toBe('USD');
  await assertFails(updateDoc(at(alice, 'ledgerAccounts/acc_cash'), { currency: 'EUR' }));
  await phone.close();
});

test('the app itself syncs a full database through the rules', async () => {
  const phone = await openTestDatabase();
  const tablet = await openTestDatabase();
  const remote = createFirestoreRemote(alice, 'alice');
  const bkash = await addAccount(phone, 'bkash', 5_000);
  await post(phone, 'income', incomeLines(bkash, 'cat_salary', minor(700)));
  await syncCycle(phone, remote);
  await syncCycle(tablet, remote);
  expect(await balance(tablet, bkash)).toBe(5_700);
  await phone.close();
  await tablet.close();
});
