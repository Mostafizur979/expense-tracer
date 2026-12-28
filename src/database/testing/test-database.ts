import { randomUUID } from 'node:crypto';

import { toLocalDate } from '@/domain/dates';
import type { Line } from '@/domain/ledger';
import { minor } from '@/domain/money';

import { createDatabase, type Database } from '../database';
import { migrate } from '../migrate';
import { USER_MIGRATIONS } from '../migrations';
import { createAccount } from '../repositories/ledger-accounts';
import { type Draft, postTransaction } from '../repositories/transactions';
import { seedUser } from '../seed';
import { openNodeConnection } from './node-connection';

export async function openTestDatabase({ seed = true } = {}): Promise<Database> {
  const connection = openNodeConnection();
  await migrate(connection, USER_MIGRATIONS);
  const db = createDatabase(connection, connection);
  if (seed) await seedUser(db, 'Test User');
  return db;
}

export const today = () => toLocalDate(new Date());

export const post = (db: Database, type: Draft['type'], lines: Line[], extra: Partial<Draft> = {}) =>
  postTransaction(db, { opId: randomUUID(), type, date: today(), lines, confirmed: { duplicate: true }, ...extra });

export async function addAccount(db: Database, type: 'bkash' | 'bank' | 'credit_card', opening = 0, creditLimit: number | null = null) {
  const result = await createAccount(
    db,
    randomUUID(),
    {
      name: type, type, icon: 'wallet', color: 'teal', includeInTotal: type !== 'credit_card',
      policy: type === 'bank' ? 'warn' : type === 'credit_card' ? 'allow' : 'block',
      creditLimit: creditLimit === null ? null : minor(creditLimit),
    },
    minor(opening)
  );
  if (!result.ok) throw new Error(result.error.code);
  return result.id;
}

export async function balance(db: Database, id: string): Promise<number> {
  return (await db.first<{ balance_minor: number }>('SELECT balance_minor FROM v_balances WHERE id = ?', [id]))!.balance_minor;
}
