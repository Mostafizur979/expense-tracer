import { randomUUID } from 'node:crypto';

import { addDays, type LocalDate } from '@/domain/dates';
import { minor } from '@/domain/money';
import { localInstant, type ReminderRules } from '@/domain/reminders';

import type { Database } from '../database';
import { runQuery } from '../query';
import { openTestDatabase, today } from '../testing/test-database';
import { createLoan, loanById, recordRepayment, updateLoanTerms } from './loans';
import { deliveredReminders, markAllRemindersRead, nextReminders, reconcileReminders, unreadReminders } from './reminders';
import { deleteTransaction } from './transactions';

const rules: ReminderRules = { on: true, time: '09:00', advanceDays: [3, 1], overdue: true };
const contact = { fullName: 'Karim', phone: '01700000000', email: '', address: '', notes: '' };
let db: Database;
beforeEach(async () => (db = await openTestDatabase()));
afterEach(() => db.close());

async function lend(dueDate: LocalDate) {
  const r = await createLoan(db, randomUUID(), { direction: 'provided', contact, amount: minor(5000), accountId: null, date: today(), dueDate, note: '' });
  return r.ok ? r.id : '';
}
const morning = (days: number, time = '08:00') => localInstant(addDays(today(), days), time);
const list = async () => (await runQuery(db, deliveredReminders)).map((r) => `${r.kind} ${r.fire_date}`);
const coming = async () => (await runQuery(db, nextReminders(99))).length;

test('time passing delivers each reminder once, however often it is planned', async () => {
  await lend(addDays(today(), 10));
  await reconcileReminders(db, rules, morning(0));
  const all = await coming();
  for (let i = 0; i < 3; i++) await reconcileReminders(db, rules, morning(0));
  expect([await coming(), await list()]).toEqual([all, []]);

  for (let i = 0; i < 3; i++) await reconcileReminders(db, rules, morning(10, '09:01'));
  expect(await list()).toEqual([`due_today ${addDays(today(), 10)}`, `upcoming ${addDays(today(), 9)}`, `upcoming ${addDays(today(), 7)}`]);
  expect((await runQuery(db, unreadReminders))[0].n).toBe(3);
  await markAllRemindersRead(db);
  await reconcileReminders(db, rules, morning(10, '09:02'));
  expect((await runQuery(db, unreadReminders))[0].n).toBe(0);
});

test('planning again without a change writes nothing', async () => {
  await lend(addDays(today(), 10));
  await reconcileReminders(db, rules, morning(0));
  const changed = jest.fn();
  db.subscribe(['reminders'], changed);
  await reconcileReminders(db, rules, morning(0));
  expect(changed).not.toHaveBeenCalled();
});

test('a paid loan loses what is still to come, and a corrected payment brings it back', async () => {
  const id = await lend(addDays(today(), 10));
  await reconcileReminders(db, rules, morning(0));
  const all = await coming();
  const [loan] = await runQuery(db, loanById(id));
  await recordRepayment(db, randomUUID(), loan, { amount: minor(5000), accountId: 'acc_cash', date: today(), note: '' });
  await reconcileReminders(db, rules, morning(0));
  expect(await coming()).toBe(0);
  const [{ id: payment }] = await db.all<{ id: string }>("SELECT id FROM transactions WHERE type = 'loan_repayment'");
  await deleteTransaction(db, randomUUID(), payment, { overdraft: true });
  await reconcileReminders(db, rules, morning(0));
  expect(await coming()).toBe(all);
});

test('a new due date, a new time and switching off replace what was planned', async () => {
  const id = await lend(addDays(today(), 10));
  await reconcileReminders(db, rules, morning(0));
  await updateLoanTerms(db, randomUUID(), id, { dueDate: addDays(today(), 20), note: '' });
  await reconcileReminders(db, { ...rules, time: '18:30' }, morning(0));
  const [first] = await runQuery(db, nextReminders(1));
  expect(first).toMatchObject({ fire_date: addDays(today(), 17), fire_at: localInstant(addDays(today(), 17), '18:30') });
  await reconcileReminders(db, { ...rules, on: false }, morning(0));
  expect(await coming()).toBe(0);
});

test('a loan due today, recorded after the reminder time, is listed at once', async () => {
  await lend(today());
  await reconcileReminders(db, rules, morning(0, '12:00'));
  expect(await list()).toEqual([`due_today ${today()}`]);
});

test('a loan that comes from another phone shows only its latest missed reminder', async () => {
  const id = await lend(addDays(today(), 5));
  await db.write((tx) => tx.run('UPDATE loans SET created_at = 0 WHERE id = ?', [id]));
  for (let i = 0; i < 2; i++) await reconcileReminders(db, rules, morning(9, '12:00'));
  expect(await list()).toEqual([`overdue ${addDays(today(), 8)}`]);
});

test('old entries disappear after 180 days and stay away', async () => {
  await lend(today());
  await reconcileReminders(db, rules, morning(0, '12:00'));
  await reconcileReminders(db, rules, morning(100));
  expect((await list()).length).toBeGreaterThan(0);
  for (let i = 0; i < 3; i++) await reconcileReminders(db, rules, morning(220));
  expect(await list()).toEqual([]);
});
