import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createDatabase, type Database } from './database';
import { DatabaseTooNewError, migrate, type Migration } from './migrate';
import { openNodeConnection } from './testing/node-connection';

const V1: Migration = {
  version: 1,
  sql: `CREATE TABLE parent (id INTEGER PRIMARY KEY);
        CREATE TABLE child (id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parent(id));`,
};
const V2: Migration = { version: 2, sql: 'ALTER TABLE parent ADD COLUMN name TEXT;' };

let folder: string;
let db: Database;
const path = () => join(folder, 'test.db');
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'expense-db-'));
  const writer = openNodeConnection(path());
  await migrate(writer, [V1]);
  db = createDatabase(writer, openNodeConnection(path()));
});

afterEach(async () => {
  await db.close();
  rmSync(folder, { recursive: true, force: true });
});

const count = async () => (await db.first<{ n: number }>('SELECT count(*) AS n FROM parent'))!.n;

test('commits all writes of a transaction', async () => {
  await db.write(async (tx) => {
    await tx.run('INSERT INTO parent (id) VALUES (?)', [1]);
    await tx.run('INSERT INTO child (id, parent_id) VALUES (?, ?)', [1, 1]);
  });
  expect(await count()).toBe(1);
});

test('rolls everything back when one step fails, then keeps working', async () => {
  const failing = db.write(async (tx) => {
    await tx.run('INSERT INTO parent (id) VALUES (1)');
    await tx.run('INSERT INTO child (id, parent_id) VALUES (1, 99)');
  });
  await expect(failing).rejects.toThrow(/FOREIGN KEY/);
  expect(await count()).toBe(0);
  await db.write((tx) => tx.run('INSERT INTO parent (id) VALUES (2)'));
  expect(await count()).toBe(1);
});

test('runs concurrent writes one after another', async () => {
  const add = () =>
    db.write(async (tx) => {
      const row = await tx.first<{ n: number }>('SELECT count(*) AS n FROM parent');
      await tick();
      await tx.run('INSERT INTO parent (id) VALUES (?)', [row!.n + 1]);
    });
  await Promise.all([add(), add(), add(), add()]);
  expect(await db.all('SELECT id FROM parent ORDER BY id')).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
});

test('readers never see an open transaction', async () => {
  const writing = db.write(async (tx) => {
    await tx.run('INSERT INTO parent (id) VALUES (1)');
    await tick();
    expect(await count()).toBe(0);
  });
  await writing;
  expect(await count()).toBe(1);
});

test('notifies only listeners of changed tables, and only after a commit', async () => {
  const onParent = jest.fn();
  const onChild = jest.fn();
  const stop = db.subscribe(['parent'], onParent);
  db.subscribe(['child'], onChild);

  await db.write((tx) => tx.run('INSERT INTO parent (id) VALUES (1)'));
  await db.write((tx) => tx.run('INSERT INTO parent (id) VALUES (1)')).catch(() => {});
  expect(onParent).toHaveBeenCalledTimes(1);
  expect(onChild).not.toHaveBeenCalled();

  stop();
  await db.write((tx) => tx.run('DELETE FROM parent'));
  expect(onParent).toHaveBeenCalledTimes(1);
});

describe('migrations', () => {
  const version = async (c: ReturnType<typeof openNodeConnection>) =>
    (await c.all<{ user_version: number }>('PRAGMA user_version'))[0].user_version;

  test('upgrades existing data and does nothing the second time', async () => {
    const c = openNodeConnection();
    await migrate(c, [V1]);
    await c.run('INSERT INTO parent (id) VALUES (7)');
    await migrate(c, [V1, V2]);
    await migrate(c, [V1, V2]);
    expect(await version(c)).toBe(2);
    expect(await c.all('SELECT id, name FROM parent')).toEqual([{ id: 7, name: null }]);
    await c.close();
  });

  test('a failed migration leaves the previous version intact', async () => {
    const c = openNodeConnection();
    const broken = { version: 2, sql: 'CREATE TABLE extra (id INTEGER); SELECT * FROM missing;' };
    await expect(migrate(c, [V1, broken])).rejects.toThrow();
    expect(await version(c)).toBe(1);
    expect(await c.all("SELECT name FROM sqlite_master WHERE name = 'extra'")).toEqual([]);
    await c.close();
  });

  test('refuses a database from a newer app and gaps in numbering', async () => {
    const c = openNodeConnection();
    await migrate(c, [V1, V2]);
    await expect(migrate(c, [V1])).rejects.toThrow(DatabaseTooNewError);
    await expect(migrate(c, [V2])).rejects.toThrow(/without gaps/);
    await c.close();
  });
});
