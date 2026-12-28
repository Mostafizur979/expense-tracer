import type { SqlConnection } from './database';

export type Migration = { version: number; sql: string };

export class DatabaseTooNewError extends Error {
  constructor() {
    super('This database was created by a newer version of the app');
    this.name = 'DatabaseTooNewError';
  }
}

/** Applies missing migrations in order. Each one and its version number commit together or not at all. */
export async function migrate(connection: SqlConnection, migrations: readonly Migration[]): Promise<void> {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) throw new Error('Migrations must be numbered 1, 2, 3 without gaps');
  });

  const [row] = await connection.all<{ user_version: number }>('PRAGMA user_version');
  if (row.user_version > migrations.length) throw new DatabaseTooNewError();

  for (const { version, sql } of migrations.slice(row.user_version)) {
    await connection.exec('BEGIN IMMEDIATE');
    try {
      await connection.exec(sql);
      await connection.exec(`PRAGMA user_version = ${version}`);
      await connection.exec('COMMIT');
    } catch (error) {
      await connection.exec('ROLLBACK').catch(() => {});
      throw error;
    }
  }
}
