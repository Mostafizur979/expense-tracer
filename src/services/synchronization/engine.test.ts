import type { Database } from '@/database/database';
import { balance, openTestDatabase, post } from '@/database/testing/test-database';
import { incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';
import type { SyncPhase } from '@/store/sync';

import { backoff, createSyncEngine, type SyncEngine } from './engine';
import { RemoteError } from './remote';
import { createMemoryRemote } from './testing/memory-remote';

const income = (db: Database, amount: number) => post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(amount)));
const until = async (done: () => boolean | Promise<boolean>) => {
  for (let i = 0; i < 200 && !(await done()); i++) await new Promise((r) => setTimeout(r, 10));
  expect(await done()).toBe(true);
};

let server: ReturnType<typeof createMemoryRemote>;
let databases: Database[];
let engines: SyncEngine[];
let phases: SyncPhase[];

async function device() {
  const db = await openTestDatabase();
  const engine = createSyncEngine({ db, remote: server, onPhase: (p) => phases.push(p), wait: () => 5, changeDelay: 5 });
  databases.push(db);
  engines.push(engine);
  return { db, engine };
}
beforeEach(() => {
  server = createMemoryRemote();
  [databases, engines, phases] = [[], [], []];
});
afterEach(async () => {
  for (const engine of engines) await engine.stop();
  for (const db of databases) await db.close();
});

test('a change on one device reaches the other without anyone asking', async () => {
  const [a, b] = [await device(), await device()];
  await Promise.all([a.engine.request(), b.engine.request()]);
  await income(a.db, 500);
  await until(async () => (await balance(b.db, 'acc_cash')) === 500);
});

test('keeps trying after failures and then settles', async () => {
  let failures = 4;
  server.trouble = () => (failures-- > 0 ? 'before' : 'none');
  const { db, engine } = await device();
  await income(db, 70);
  await engine.request();
  await until(() => phases.at(-1) === 'idle');
  expect(phases.filter((p) => p === 'waiting')).toHaveLength(4);
  expect(await db.all("SELECT * FROM outbox WHERE state <> 'done'")).toEqual([]);
});

test('an ended session stops the attempts', async () => {
  const { engine } = await device();
  server.trouble = () => {
    throw new RemoteError('sign_in', 'unauthenticated');
  };
  await engine.request();
  await new Promise((r) => setTimeout(r, 40));
  expect(phases).toEqual(['syncing', 'sign_in']);
});

test('stopping waits for the running cycle and allows no new one', async () => {
  const { db, engine } = await device();
  void engine.request();
  await engine.stop();
  const count = phases.length;
  await income(db, 1);
  await engine.request();
  expect(phases).toHaveLength(count);
});

test('waits grow up to fifteen minutes', () => {
  expect([1, 2, 3, 20].map((n) => backoff(n, () => 1))).toEqual([4_000, 8_000, 16_000, 900_000]);
  expect(backoff(5, () => 0)).toBe(0);
});
