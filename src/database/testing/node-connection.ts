import { DatabaseSync } from 'node:sqlite';

import type { SqlConnection } from '../database';

/** Real SQLite for tests. Never import this from app code. */
export function openNodeConnection(path = ':memory:'): SqlConnection {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params = []) => void db.prepare(sql).run(...params),
    all: async <T>(sql: string, params: readonly (string | number | null)[] = []) =>
      db.prepare(sql).all(...params) as T[],
    close: async () => db.close(),
  };
}
