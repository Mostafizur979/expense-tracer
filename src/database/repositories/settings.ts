import { CURRENCIES, type CurrencyCode } from '@/domain/money';

import type { Database, Reader, Writer } from '../database';
import { createEntity, type Operation, patchEntity, runOperation } from '../operation';
import { query } from '../query';

/** Choices that follow the user to every device. Appearance and reminders belong to the device instead. */
export type SettingId = 'currency' | 'default_account';

export const settingById = (id: SettingId) => query<{ value: string | null }>(['settings'], 'SELECT value FROM settings WHERE id = ?', [id]);

export async function baseCurrency(db: Pick<Reader, 'first'>): Promise<CurrencyCode> {
  const row = await db.first<{ value: string }>("SELECT value FROM settings WHERE id = 'currency'");
  return row && Object.hasOwn(CURRENCIES, row.value) ? (row.value as CurrencyCode) : 'BDT';
}

async function put(tx: Writer, op: Operation, id: SettingId, value: string | null): Promise<void> {
  if (await tx.first('SELECT 1 AS found FROM settings WHERE id = ?', [id])) await patchEntity(tx, op, 'settings', id, { value });
  else await createEntity(tx, op, 'settings', { id, value, updated_at: Date.now() });
}

export const setDefaultAccount = (db: Database, opId: string, accountId: string | null) =>
  runOperation(db, opId, 'settings.update', (tx, op) => put(tx, op, 'default_account', accountId));

export const recordsExist = query<{ n: 0 | 1 }>(['transactions'], 'SELECT EXISTS (SELECT 1 FROM transactions) AS n');

/** False once a transaction exists, because its amounts would silently get another meaning. */
export async function changeCurrency(db: Database, opId: string, currency: CurrencyCode): Promise<boolean> {
  const done = await runOperation(db, opId, 'settings.currency', async (tx, op) => {
    if (await tx.first('SELECT 1 AS found FROM transactions LIMIT 1')) return false;
    for (const { id } of await tx.all<{ id: string }>('SELECT id FROM ledger_accounts')) await patchEntity(tx, op, 'ledger_accounts', id, { currency });
    await put(tx, op, 'currency', currency);
    return true;
  });
  return done ?? true;
}
