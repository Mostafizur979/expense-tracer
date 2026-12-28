import { type CsvValue, toCsv } from '@/domain/csv';
import { type DetailedLine, type TransactionType } from '@/domain/ledger';
import { minor } from '@/domain/money';

import type { Database } from '../database';
import { runQuery } from '../query';
import { type HistoryFilter, historyQuery, readHistory } from './history';

export type CsvTexts = { headers: readonly string[]; type: (type: TransactionType) => string; name: (name: string) => string };

/** One row per transaction with the current filters. Dates are ISO, so every spreadsheet sorts them. */
export async function transactionsCsv(db: Database, filter: HistoryFilter, texts: CsvTexts): Promise<string> {
  const rows = await runQuery(db, historyQuery(filter, -1));
  const body = rows.map((row): CsvValue[] => {
    const item = readHistory(row);
    const names = (list: DetailedLine[]) => list.map((l) => texts.name(l.name)).join('; ');
    const own = item.lines.filter((l) => l.kind === 'account');
    const side = item.type === 'journal' ? item.lines : own;
    return [
      row.txn_date,
      texts.type(row.type),
      names(side.filter((l) => l.amount < 0)),
      names(side.filter((l) => l.amount > 0)),
      item.type === 'journal' || !item.category ? null : texts.name(item.category.name),
      row.contact_name,
      { amount: item.amount },
      item.fee > 0 ? { amount: minor(item.fee) } : null,
      row.voucher_no,
      row.reference_no,
      row.note,
    ];
  });
  return toCsv([texts.headers, ...body]);
}

/** Everything the user recorded. Bookkeeping of sync and of this device stays out. */
const TABLES = ['user_profile', 'settings', 'ledger_accounts', 'contacts', 'loans', 'transactions', 'entries', 'budgets', 'attachments'] as const;
const PRIVATE = new Set(['rev', 'sync_state', 'sealed', 'device_id', 'op_id', 'local_path', 'upload_state', 'upload_attempts', 'next_attempt_at']);

/** A complete copy of the records, including corrected ones. Amounts are whole minor units, such as paisa. */
export async function recordsJson(db: Database, now = new Date()): Promise<string> {
  const data: Record<string, unknown> = { app: 'Expense Tracker', format: 1, exportedAt: now.toISOString(), amounts: 'integer minor units' };
  // One read per table, inside a write slot, so nothing changes in between.
  await db.write(async (tx) => {
    for (const table of TABLES) {
      const rows = await tx.all<Record<string, unknown>>(`SELECT * FROM ${table}`);
      data[table] = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([key, value]) => !PRIVATE.has(key) && value !== null)));
    }
  });
  return JSON.stringify(data, null, 2);
}
