import { getRandomBytes, randomUUID } from 'expo-crypto';

import { SYSTEM, TRANSFER_FEES } from '@/domain/ledger';

import type { Database } from './database';
import { createEntity, runOperation } from './operation';

type Seed = readonly [slug: string, name: string, icon: string, color: string];

const EXPENSE: readonly Seed[] = [
  ['food', 'Food', 'food', 'orange'],
  ['transportation', 'Transportation', 'transport', 'blue'],
  ['shopping', 'Shopping', 'shopping', 'pink'],
  ['rent', 'Rent', 'rent', 'brown'],
  ['healthcare', 'Healthcare', 'health', 'red'],
  ['education', 'Education', 'education', 'indigo'],
  ['entertainment', 'Entertainment', 'entertainment', 'purple'],
  ['utility_bills', 'Utility Bills', 'bills', 'amber'],
  ['transfer_fees', 'Transfer Fees', 'fees', 'gray'],
  ['loan_write_off', 'Loan Write-off', 'loans', 'gray'],
  ['other_expense', 'Other', 'other', 'gray'],
];

const INCOME: readonly Seed[] = [
  ['salary', 'Salary', 'salary', 'green'],
  ['freelancing', 'Freelancing', 'work', 'teal'],
  ['business', 'Business', 'business', 'blue'],
  ['investment', 'Investment', 'investment', 'indigo'],
  ['bonus', 'Bonus', 'bonus', 'amber'],
  ['gift', 'Gift', 'gift', 'pink'],
  ['loan_forgiven', 'Loan Forgiven', 'loans', 'gray'],
  ['other_income', 'Other', 'other', 'gray'],
];

/** No 0/O or 1/I/L, because people read voucher numbers aloud. */
const CODE_LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const deviceCode = () => Array.from(getRandomBytes(4), (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('');

/** Fills an empty database. Fixed IDs make the same rows on two devices the same documents. */
export async function seedUser(db: Database, fullName: string): Promise<void> {
  if (await db.first('SELECT 1 AS seeded FROM ledger_accounts LIMIT 1')) return;
  if (TRANSFER_FEES !== 'cat_transfer_fees') throw new Error('Seed and ledger disagree about the fee category');

  await runOperation(db, randomUUID(), 'user.seed', async (tx, op) => {
    const now = Date.now();
    const base = { currency: 'BDT', is_default: 1, created_at: now, updated_at: now };
    const optional = { ifAbsent: true } as const;

    await tx.run('INSERT INTO sync_kv (key, value) VALUES (?, ?), (?, ?)', ['device_id', randomUUID(), 'device_code', deviceCode()]);
    await createEntity(tx, op, 'user_profile', { id: 'main', full_name: fullName, updated_at: now }, optional);

    const system = [
      [SYSTEM.openingEquity, 'equity', 'Opening Balance Equity'],
      [SYSTEM.adjustments, 'equity', 'Balance Adjustments'],
      [SYSTEM.loansReceivable, 'asset', 'Loans Receivable'],
      [SYSTEM.loansPayable, 'liability', 'Loans Payable'],
    ];
    for (const [id, ledgerClass, name] of system) {
      await createEntity(tx, op, 'ledger_accounts', { id, kind: 'system', class: ledgerClass, name, ...base }, optional);
    }
    await createEntity(
      tx,
      op,
      'ledger_accounts',
      {
        id: 'acc_cash', kind: 'account', class: 'asset', name: 'Cash', icon: 'cash', color: 'green',
        account_type: 'cash', include_in_total: 1, overdraft_policy: 'block', sort_order: 1, ...base,
      },
      optional
    );
    let order = 1;
    for (const [ledgerClass, seeds] of [['expense', EXPENSE], ['income', INCOME]] as const) {
      for (const [slug, name, icon, color] of seeds) {
        const row = { id: `cat_${slug}`, kind: 'category', class: ledgerClass, name, icon, color, sort_order: order++, ...base };
        await createEntity(tx, op, 'ledger_accounts', row, optional);
      }
    }
  });
}
