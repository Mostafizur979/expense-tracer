export type SqlValue = string | number | null;
export type SqlParams = readonly SqlValue[];

/** One SQLite connection. Implemented by expo-sqlite in the app and by node:sqlite in tests. */
export interface SqlConnection {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParams): Promise<void>;
  all<T>(sql: string, params?: SqlParams): Promise<T[]>;
  close(): Promise<void>;
}

export interface Reader {
  all<T>(sql: string, params?: SqlParams): Promise<T[]>;
  first<T>(sql: string, params?: SqlParams): Promise<T | null>;
}

export interface Writer extends Reader {
  run(sql: string, params?: SqlParams): Promise<void>;
  /** Undoes only `work` when it fails, so the transaction can go on. Returns the error, or null. */
  attempt(work: () => Promise<void>): Promise<Error | null>;
}

export interface Database extends Reader {
  /** Runs `work` alone in one transaction. Commits everything or nothing. Do not nest calls. */
  write<T>(work: (tx: Writer) => Promise<T>): Promise<T>;
  /** Calls `listener` after each commit that changed one of `tables`. */
  subscribe(tables: readonly string[], listener: () => void): () => void;
  close(): Promise<void>;
}

const reader = (connection: SqlConnection): Reader => ({
  all: (sql, params) => connection.all(sql, params),
  first: async <T>(sql: string, params?: SqlParams) => (await connection.all<T>(sql, params))[0] ?? null,
});

const WRITE_TARGET = /^\s*(?:insert(?:\s+or\s+\w+)?\s+into|replace\s+into|update(?:\s+or\s+\w+)?|delete\s+from)\s+(\w+)/i;

/**
 * Writes share one connection and wait for each other, so a statement from elsewhere can never slip
 * into an open transaction. expo-sqlite's withExclusiveTransactionAsync is not used because its new
 * connection has neither the encryption key nor foreign keys enabled.
 */
export function createDatabase(writer: SqlConnection, readFrom: SqlConnection): Database {
  const listeners = new Set<{ tables: ReadonlySet<string>; listener: () => void }>();
  let queue: Promise<unknown> = Promise.resolve();

  async function transaction<T>(work: (tx: Writer) => Promise<T>): Promise<T> {
    const changed = new Set<string>();
    const tx: Writer = {
      ...reader(writer),
      run: (sql, params) => {
        const table = WRITE_TARGET.exec(sql)?.[1];
        if (!table) throw new Error('tx.run accepts INSERT, UPDATE and DELETE statements only');
        changed.add(table.toLowerCase());
        return writer.run(sql, params);
      },
      attempt: async (work) => {
        await writer.exec('SAVEPOINT attempt');
        try {
          await work();
          await writer.exec('RELEASE attempt');
          return null;
        } catch (error) {
          await writer.exec('ROLLBACK TO attempt; RELEASE attempt');
          return error instanceof Error ? error : new Error(String(error));
        }
      },
    };

    await writer.exec('BEGIN IMMEDIATE');
    let result: T;
    try {
      result = await work(tx);
      await writer.exec('COMMIT');
    } catch (error) {
      // SQLite may already have rolled back, for example when the disk is full.
      await writer.exec('ROLLBACK').catch(() => {});
      throw error;
    }
    for (const { tables, listener } of [...listeners]) {
      if ([...changed].some((table) => tables.has(table))) listener();
    }
    return result;
  }

  return {
    ...reader(readFrom),
    write(work) {
      const run = queue.then(() => transaction(work));
      queue = run.catch(() => {});
      return run;
    },
    subscribe(tables, listener) {
      const entry = { tables: new Set(tables.map((t) => t.toLowerCase())), listener };
      listeners.add(entry);
      return () => listeners.delete(entry);
    },
    async close() {
      await queue;
      listeners.clear();
      if (readFrom !== writer) await readFrom.close();
      await writer.close();
    },
  };
}
