import { randomUUID } from 'expo-crypto';

import { toLocalDate } from '@/domain/dates';
import { adjustmentLines, type LedgerClass, natural, openingLines, type OverdraftPolicy } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';

import type { Database, Writer } from '../database';
import { createEntity, patchEntity, runOperation } from '../operation';
import { query } from '../query';
import { baseCurrency } from './settings';
import { asResult, type Confirmed, postInOperation, postTransaction, type PostResult } from './transactions';

export const ACCOUNT_TYPES = ['cash', 'bkash', 'nagad', 'rocket', 'bank', 'mobile_wallet', 'credit_card', 'other'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const accountClass = (type: AccountType): LedgerClass => (type === 'credit_card' ? 'liability' : 'asset');

/** Accepted answer to Q-11. */
export const defaultPolicy = (type: AccountType): OverdraftPolicy =>
  type === 'bank' || type === 'other' ? 'warn' : type === 'credit_card' ? 'allow' : 'block';

export type AccountRow = {
  id: string;
  class: 'asset' | 'liability';
  name: string;
  currency: string;
  icon: string;
  color: string;
  account_type: AccountType;
  include_in_total: 0 | 1;
  overdraft_policy: OverdraftPolicy;
  credit_limit_minor: Minor | null;
  archived_at: number | null;
  created_at: number;
  balance_minor: Minor;
};

const ACCOUNT_TABLES = ['ledger_accounts', 'entries', 'transactions'];
const ACCOUNT_SQL = `SELECT a.*, b.balance_minor FROM ledger_accounts a JOIN v_balances b ON b.id = a.id
                      WHERE a.kind = 'account' AND a.deleted_at IS NULL`;

export const allAccounts = query<AccountRow>(ACCOUNT_TABLES, `${ACCOUNT_SQL} ORDER BY a.archived_at IS NOT NULL, a.sort_order, a.created_at, a.id`);
export const accountById = (id: string) => query<AccountRow>(ACCOUNT_TABLES, `${ACCOUNT_SQL} AND a.id = ?`, [id]);

export type CategoryRow = {
  id: string;
  class: 'income' | 'expense';
  name: string;
  icon: string;
  color: string;
  archived_at: number | null;
  is_default: 0 | 1;
};

const CATEGORY_SQL = `SELECT id, class, name, icon, color, archived_at, is_default FROM ledger_accounts
                       WHERE kind = 'category' AND deleted_at IS NULL`;

export const allCategories = query<CategoryRow>(
  ['ledger_accounts'],
  `${CATEGORY_SQL} ORDER BY archived_at IS NOT NULL, sort_order, created_at, id`
);

export type AccountInput = {
  name: string;
  type: AccountType;
  icon: string;
  color: string;
  includeInTotal: boolean;
  policy: OverdraftPolicy;
  creditLimit: Minor | null;
};

const accountColumns = (input: AccountInput) => ({
  name: input.name.trim(),
  icon: input.icon,
  color: input.color,
  include_in_total: input.includeInTotal ? 1 : 0,
  overdraft_policy: input.policy,
  credit_limit_minor: input.type === 'credit_card' ? input.creditLimit : null,
});

const nextSortOrder = async (tx: Writer) =>
  (await tx.first<{ n: number }>('SELECT ifnull(max(sort_order), 0) + 1 AS n FROM ledger_accounts'))!.n;

/** Creates the account and its opening balance as one operation. */
export function createAccount(db: Database, opId: string, input: AccountInput, opening: Minor): Promise<PostResult> {
  return asResult(
    runOperation(db, opId, 'account.create', async (tx, op) => {
      const id = randomUUID();
      const now = Date.now();
      const ledgerClass = accountClass(input.type);
      await createEntity(tx, op, 'ledger_accounts', {
        id,
        kind: 'account',
        class: ledgerClass,
        account_type: input.type,
        currency: await baseCurrency(tx),
        sort_order: await nextSortOrder(tx),
        created_at: now,
        updated_at: now,
        ...accountColumns(input),
      });
      if (opening !== 0) {
        await postInOperation(tx, op, {
          opId,
          type: 'opening_balance',
          date: toLocalDate(new Date()),
          lines: openingLines(id, ledgerClass, opening),
        });
      }
      return id;
    }).then((id) => id ?? '')
  );
}

export const updateAccount = (db: Database, opId: string, id: string, input: AccountInput) =>
  runOperation(db, opId, 'account.update', (tx, op) => patchEntity(tx, op, 'ledger_accounts', id, accountColumns(input)));

export type LiveOpening = { id: string; balance: Minor };

export async function openingBalance(db: Pick<Database, 'first'>, accountId: string): Promise<LiveOpening | null> {
  const row = await db.first<{ id: string; class: LedgerClass; amount_minor: number }>(
    `SELECT t.id, a.class, e.amount_minor FROM v_live_transactions t
       JOIN entries e ON e.transaction_id = t.id JOIN ledger_accounts a ON a.id = e.ledger_account_id
      WHERE t.type = 'opening_balance' AND a.id = ? LIMIT 1`,
    [accountId]
  );
  return row && { id: row.id, balance: natural(row.class, row.amount_minor) };
}

/** False when the account still holds money. */
export async function setAccountArchived(db: Database, opId: string, id: string, archived: boolean): Promise<boolean> {
  const done = await runOperation(db, opId, archived ? 'account.archive' : 'account.restore', async (tx, op) => {
    const row = await tx.first<{ total: number }>('SELECT ifnull(sum(amount_minor), 0) AS total FROM entries WHERE ledger_account_id = ?', [id]);
    if (archived && row!.total !== 0) return false;
    await patchEntity(tx, op, 'ledger_accounts', id, { archived_at: archived ? Date.now() : null });
    return true;
  });
  return done ?? true;
}

/** Makes the recorded balance equal the real one. Posts to equity, so spending reports are not affected. */
export async function correctBalance(
  db: Database,
  opId: string,
  accountId: string,
  realBalance: Minor,
  note: string,
  confirmed?: Confirmed
): Promise<PostResult> {
  const account = await db.first<AccountRow>(accountById(accountId).sql, [accountId]);
  if (!account) return { ok: false, error: { code: 'not_found' } };
  const change = minor(realBalance - account.balance_minor);
  if (change === 0) return { ok: false, error: { code: 'no_difference' } };
  return postTransaction(db, {
    opId,
    type: 'adjustment',
    date: toLocalDate(new Date()),
    lines: adjustmentLines(accountId, account.class, change),
    note,
    confirmed,
  });
}

export type CategoryInput = { name: string; class: 'income' | 'expense'; icon: string; color: string };

export const createCategory = (db: Database, opId: string, input: CategoryInput) =>
  runOperation(db, opId, 'category.create', async (tx, op) => {
    const now = Date.now();
    await createEntity(tx, op, 'ledger_accounts', {
      id: randomUUID(),
      kind: 'category',
      class: input.class,
      name: input.name.trim(),
      icon: input.icon,
      color: input.color,
      currency: await baseCurrency(tx),
      sort_order: await nextSortOrder(tx),
      created_at: now,
      updated_at: now,
    });
  });

export const updateCategory = (db: Database, opId: string, id: string, input: Omit<CategoryInput, 'class'>) =>
  runOperation(db, opId, 'category.update', (tx, op) =>
    patchEntity(tx, op, 'ledger_accounts', id, { name: input.name.trim(), icon: input.icon, color: input.color })
  );

export const setCategoryArchived = (db: Database, opId: string, id: string, archived: boolean) =>
  runOperation(db, opId, archived ? 'category.archive' : 'category.restore', (tx, op) =>
    patchEntity(tx, op, 'ledger_accounts', id, { archived_at: archived ? Date.now() : null })
  );

/** False when transactions or budgets use the category, also corrected ones. Offer to archive instead. */
export async function deleteCategory(db: Database, opId: string, id: string): Promise<boolean> {
  const done = await runOperation(db, opId, 'category.delete', async (tx, op) => {
    const used = await tx.first(
      `SELECT 1 AS used WHERE EXISTS (SELECT 1 FROM entries WHERE ledger_account_id = ?1)
                           OR EXISTS (SELECT 1 FROM budgets WHERE category_id = ?1)`,
      [id]
    );
    if (used) return false;
    await patchEntity(tx, op, 'ledger_accounts', id, { deleted_at: Date.now() });
    return true;
  });
  return done ?? true;
}

/** Active rows with the same name, for a warning only. */
export async function nameExists(db: Database, kind: 'account' | 'category', name: string, exceptId?: string): Promise<boolean> {
  const row = await db.first(
    'SELECT 1 AS found FROM ledger_accounts WHERE kind = ? AND deleted_at IS NULL AND lower(name) = lower(?) AND id <> ? LIMIT 1',
    [kind, name.trim(), exceptId ?? '']
  );
  return row !== null;
}
