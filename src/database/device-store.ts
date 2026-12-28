import * as SQLite from 'expo-sqlite';

import type { Database } from './database';
import { DatabaseUnreadableError, openDatabase } from './open';

const NAME = 'device.db';
const MIGRATIONS = [
  { version: 1, sql: 'CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT, WITHOUT ROWID;' },
];

let opening: Promise<Database> | undefined;

async function open(): Promise<Database> {
  try {
    return await openDatabase(NAME, MIGRATIONS);
  } catch (error) {
    if (!(error instanceof DatabaseUnreadableError)) throw error;
    // Holds only appearance choices and the login session, so starting over costs one sign-in.
    await SQLite.deleteDatabaseAsync(NAME);
    return openDatabase(NAME, MIGRATIONS);
  }
}

function database(): Promise<Database> {
  opening ??= open().catch((error) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

/** Encrypted key-value storage for things that exist before anyone signs in. No financial data. */
export const deviceStore = {
  async getItem(key: string): Promise<string | null> {
    const row = await (await database()).first<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
    return row?.value ?? null;
  },
  async setItem(key: string, value: string): Promise<void> {
    await (await database()).write((tx) =>
      tx.run('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value])
    );
  },
  async removeItem(key: string): Promise<void> {
    await (await database()).write((tx) => tx.run('DELETE FROM kv WHERE key = ?', [key]));
  },
};
