import { randomUUID } from 'expo-crypto';

import { type LocalDate, toLocalDate } from '@/domain/dates';
import {
  checkBalance,
  checkLines,
  type LedgerClass,
  type LedgerKind,
  type Line,
  type LineProblem,
  natural,
  type OverdraftPolicy,
  reversalLines,
  type TransactionType,
  voucherPrefix,
} from '@/domain/ledger';
import type { Minor } from '@/domain/money';

import type { Database, Writer } from '../database';
import { type Operation, runOperation } from '../operation';
import { addAttachments, type StagedImage } from './attachments';

export type Draft = {
  /** Created when the form opens, so a double tap or a retry posts once. */
  opId: string;
  type: Exclude<TransactionType, 'reversal'>;
  date: LocalDate;
  lines: Line[];
  note?: string;
  referenceNo?: string;
  loanId?: string;
  /** The posted transaction this one corrects. */
  replaces?: string;
  images?: StagedImage[];
  confirmed?: Confirmed;
};

export type Confirmed = { overdraft?: boolean; duplicate?: boolean };

export type PostError =
  | { code: LineProblem | 'future_date' | 'not_found' | 'archived' | 'already_corrected' | 'no_difference' | 'confirm_duplicate' | 'before_loan' }
  | { code: 'loan_overpaid' | 'loan_has_repayments' }
  | { code: 'insufficient' | 'over_limit' | 'confirm_overdraft'; accountName: string; balance: Minor };

export type PostResult = { ok: true; id: string } | { ok: false; error: PostError };

/** Thrown inside the SQL transaction so that everything written so far is rolled back. */
export class PostFailure extends Error {
  constructor(readonly error: PostError) {
    super(error.code);
    this.name = 'PostFailure';
  }
}

const fail = (error: PostError): never => {
  throw new PostFailure(error);
};

export async function asResult(work: Promise<string>): Promise<PostResult> {
  try {
    return { ok: true, id: await work };
  } catch (error) {
    if (error instanceof PostFailure) return { ok: false, error: error.error };
    throw error;
  }
}

type AccountRow = {
  id: string;
  kind: LedgerKind;
  class: LedgerClass;
  name: string;
  currency: string;
  overdraft_policy: OverdraftPolicy | null;
  credit_limit_minor: number | null;
  archived_at: number | null;
  deleted_at: number | null;
};

type HeaderRow = {
  id: string;
  type: TransactionType;
  txn_date: LocalDate;
  currency: string;
  loan_id: string | null;
  voucher_no: string | null;
  reversed: number;
};

const naturalBalance = async (tx: Writer, account: AccountRow): Promise<Minor> => {
  const row = await tx.first<{ total: number }>('SELECT ifnull(sum(amount_minor), 0) AS total FROM entries WHERE ledger_account_id = ?', [
    account.id,
  ]);
  return natural(account.class, row!.total);
};

async function loadAccounts(tx: Writer, ids: readonly string[]): Promise<Map<string, AccountRow>> {
  const unique = [...new Set(ids)];
  const rows = await tx.all<AccountRow>(`SELECT * FROM ledger_accounts WHERE id IN (${unique.map(() => '?').join(', ')})`, unique);
  return new Map(rows.map((r) => [r.id, r]));
}

async function loadPosted(tx: Writer, id: string) {
  const header = await tx.first<HeaderRow>(
    `SELECT t.id, t.type, t.txn_date, t.currency, t.loan_id, t.voucher_no,
            EXISTS (SELECT 1 FROM transactions r WHERE r.reverses_id = t.id) AS reversed
       FROM transactions t WHERE t.id = ?`,
    [id]
  );
  if (!header || header.type === 'reversal') return fail({ code: 'not_found' });
  if (header.reversed) return fail({ code: 'already_corrected' });
  const rows = await tx.all<{ ledger_account_id: string; amount_minor: Minor; loan_id: string | null }>(
    'SELECT ledger_account_id, amount_minor, loan_id FROM entries WHERE transaction_id = ? ORDER BY line_no',
    [id]
  );
  const lines: Line[] = rows.map((r) => ({
    accountId: r.ledger_account_id,
    amount: r.amount_minor,
    ...(r.loan_id && { loanId: r.loan_id }),
  }));
  return { header, lines };
}

type Header = {
  id: string;
  type: TransactionType;
  date: LocalDate;
  currency: string;
  reversesId?: string;
  replacesId?: string;
  loanId?: string | null;
  voucherNo?: string | null;
  referenceNo?: string;
  note?: string;
};

/** The only place that posts entries made on this device. The database itself refuses to seal anything unbalanced. */
async function insertPosted(tx: Writer, op: Operation, header: Header, lines: readonly Line[]): Promise<void> {
  const now = Date.now();
  const device = await tx.first<{ value: string }>("SELECT value FROM sync_kv WHERE key = 'device_id'");
  const deviceId = device?.value ?? 'unknown';
  await tx.run(
    `INSERT INTO transactions (id, type, txn_date, currency, reverses_id, replaces_id, loan_id, voucher_no, reference_no, note,
                               device_id, op_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      header.id, header.type, header.date, header.currency, header.reversesId ?? null, header.replacesId ?? null,
      header.loanId ?? null, header.voucherNo ?? null, header.referenceNo || null, header.note || null, deviceId, op.opId, now, now,
    ]
  );
  for (const [index, line] of lines.entries()) {
    await tx.run('INSERT INTO entries (transaction_id, line_no, ledger_account_id, amount_minor, loan_id) VALUES (?, ?, ?, ?, ?)', [
      header.id, index, line.accountId, line.amount, line.loanId ?? null,
    ]);
    op.refs.add(line.accountId);
  }
  await tx.run('UPDATE transactions SET sealed = 1 WHERE id = ?', [header.id]);

  const optional = Object.entries({
    reversesId: header.reversesId,
    replacesId: header.replacesId,
    loanId: header.loanId,
    voucherNo: header.voucherNo,
    referenceNo: header.referenceNo,
    note: header.note,
  }).filter(([, value]) => value);
  op.creates.push({
    path: `transactions/${header.id}`,
    data: {
      id: header.id,
      type: header.type,
      txnDate: header.date,
      currency: header.currency,
      deviceId,
      createdAt: now,
      updatedAt: now,
      lines: lines.map((l) => ({ a: l.accountId, m: l.amount, l: l.loanId ?? null })),
      ...Object.fromEntries(optional),
    },
  });
  for (const ref of [header.id, header.reversesId, header.replacesId, header.loanId]) if (ref) op.refs.add(ref);
}

async function reverse(tx: Writer, op: Operation, id: string) {
  const original = await loadPosted(tx, id);
  await insertPosted(
    tx,
    op,
    {
      id: `rev_${id}`,
      type: 'reversal',
      // Same date as the original, so the pair cancels within one reporting period.
      date: original.header.txn_date,
      currency: original.header.currency,
      reversesId: id,
      loanId: original.header.loan_id,
    },
    reversalLines(original.lines)
  );
  return original;
}

/** `soft` asks for confirmation where the account's policy would refuse. */
async function checkBalances(
  tx: Writer,
  accounts: Iterable<AccountRow>,
  before: ReadonlyMap<string, Minor>,
  confirmed: boolean,
  soft: boolean
): Promise<void> {
  for (const account of accounts) {
    if (account.kind !== 'account') continue;
    const start = before.get(account.id)!;
    const verdict = checkBalance(
      { class: account.class, overdraftPolicy: account.overdraft_policy!, creditLimit: account.credit_limit_minor },
      start,
      await naturalBalance(tx, account)
    );
    if (verdict === 'ok') continue;
    const details = { accountName: account.name, balance: start };
    if (verdict !== 'confirm' && !soft) fail({ code: verdict, ...details });
    if (!confirmed) fail({ code: 'confirm_overdraft', ...details });
  }
}

async function outstandingOf(tx: Writer, loanId: string): Promise<number> {
  return (await tx.first<{ n: number }>('SELECT outstanding_minor AS n FROM v_loans WHERE id = ?', [loanId]))?.n ?? 0;
}

/** Refuses anything that leaves more paid back than was lent, unless it repairs a loan that already is. */
async function checkLoan(tx: Writer, loanId: string, before: number, code: 'loan_overpaid' | 'loan_has_repayments'): Promise<void> {
  const after = await outstandingOf(tx, loanId);
  if (after < 0 && after < before) fail({ code });
  const early = await tx.first(
    `SELECT 1 AS found FROM v_live_transactions r JOIN v_live_transactions d ON d.loan_id = r.loan_id AND d.type = 'loan_disbursement'
      WHERE r.loan_id = ? AND r.type <> 'loan_disbursement' AND r.txn_date < d.txn_date LIMIT 1`,
    [loanId]
  );
  if (early) fail({ code: 'before_loan' });
}

async function balancesOf(tx: Writer, accounts: Iterable<AccountRow>): Promise<Map<string, Minor>> {
  const result = new Map<string, Minor>();
  for (const account of accounts) if (account.kind === 'account') result.set(account.id, await naturalBalance(tx, account));
  return result;
}

async function nextVoucherNo(tx: Writer, date: LocalDate): Promise<string> {
  const code = await tx.first<{ value: string }>("SELECT value FROM sync_kv WHERE key = 'device_code'");
  const prefix = voucherPrefix(date, code?.value ?? '0000');
  const last = await tx.first<{ n: number | null }>(
    'SELECT max(CAST(substr(voucher_no, ?) AS INTEGER)) AS n FROM transactions WHERE substr(voucher_no, 1, ?) = ?',
    [prefix.length + 1, prefix.length, prefix]
  );
  return prefix + String((last?.n ?? 0) + 1).padStart(4, '0');
}

const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;

async function hasLikelyDuplicate(tx: Writer, draft: Draft): Promise<boolean> {
  const candidates = await tx.all<{ id: string }>(
    'SELECT id FROM v_live_transactions WHERE type = ? AND txn_date = ? AND created_at >= ? LIMIT 20',
    [draft.type, draft.date, Date.now() - DUPLICATE_WINDOW_MS]
  );
  const wanted = JSON.stringify(draft.lines.map((l) => [l.accountId, l.amount]));
  for (const { id } of candidates) {
    const { lines } = await loadPosted(tx, id);
    if (JSON.stringify(lines.map((l) => [l.accountId, l.amount])) === wanted) return true;
  }
  return false;
}

/** Validates and posts inside an open operation. Throws PostFailure. */
export async function postInOperation(tx: Writer, op: Operation, draft: Draft): Promise<string> {
  if (draft.date > toLocalDate(new Date())) fail({ code: 'future_date' });

  const original = draft.replaces ? await loadPosted(tx, draft.replaces) : undefined;
  if (original && original.header.type !== draft.type) fail({ code: 'not_found' });

  const allIds = [...draft.lines, ...(original?.lines ?? [])].map((l) => l.accountId);
  const accounts = await loadAccounts(tx, allIds);
  const inOriginal = new Set(original?.lines.map((l) => l.accountId));
  for (const { accountId } of draft.lines) {
    const account = accounts.get(accountId);
    if (!account || account.deleted_at) fail({ code: 'not_found' });
    else if (account.archived_at && !inOriginal.has(accountId)) fail({ code: 'archived' });
  }
  const problem = checkLines(draft.type, draft.lines, accounts);
  if (problem) fail({ code: problem });

  const watched = ['income', 'expense', 'transfer'].includes(draft.type) && !original;
  if (watched && !draft.confirmed?.duplicate && (await hasLikelyDuplicate(tx, draft))) fail({ code: 'confirm_duplicate' });

  const loanId = draft.loanId ?? original?.header.loan_id ?? undefined;
  const outstanding = loanId ? await outstandingOf(tx, loanId) : 0;
  const before = await balancesOf(tx, accounts.values());
  if (draft.replaces) await reverse(tx, op, draft.replaces);

  const id = randomUUID();
  await insertPosted(
    tx,
    op,
    {
      id,
      type: draft.type,
      date: draft.date,
      currency: accounts.get(draft.lines[0].accountId)!.currency,
      replacesId: draft.replaces,
      loanId,
      voucherNo: draft.type === 'journal' ? (original?.header.voucher_no ?? (await nextVoucherNo(tx, draft.date))) : null,
      referenceNo: draft.referenceNo?.trim(),
      note: draft.note?.trim(),
    },
    draft.lines
  );
  // An adjustment states a fact about the real account, so there is nothing to refuse.
  if (draft.type !== 'adjustment') {
    await checkBalances(tx, accounts.values(), before, !!draft.confirmed?.overdraft, draft.type === 'opening_balance');
  }
  if (loanId) await checkLoan(tx, loanId, outstanding, 'loan_overpaid');
  if (draft.images?.length) await addAttachments(tx, op, 'transaction', id, draft.images);
  return id;
}

async function idOfOperation(db: Database, opId: string): Promise<string> {
  const row = await db.first<{ id: string }>("SELECT id FROM transactions WHERE op_id = ? ORDER BY type = 'reversal' LIMIT 1", [opId]);
  if (!row) throw new Error('The operation was already used for something else');
  return row.id;
}

/** Posts a transaction, or corrects an existing one when `replaces` is set. */
export function postTransaction(db: Database, draft: Draft): Promise<PostResult> {
  const kind = draft.replaces ? 'transaction.replace' : 'transaction.post';
  return asResult(
    runOperation(db, draft.opId, kind, (tx, op) => postInOperation(tx, op, draft)).then((id) => id ?? idOfOperation(db, draft.opId))
  );
}

/** "Delete" for the user. The original stays in the correction history. */
export function deleteTransaction(db: Database, opId: string, id: string, confirmed: Confirmed = {}): Promise<PostResult> {
  return asResult(
    runOperation(db, opId, 'transaction.reverse', async (tx, op) => {
      const { header, lines } = await loadPosted(tx, id);
      const loanId = header.loan_id;
      const outstanding = loanId ? await outstandingOf(tx, loanId) : 0;
      const accounts = await loadAccounts(tx, lines.map((l) => l.accountId));
      const before = await balancesOf(tx, accounts.values());
      await reverse(tx, op, id);
      if (loanId) await checkLoan(tx, loanId, outstanding, 'loan_has_repayments');
      await checkBalances(tx, accounts.values(), before, !!confirmed.overdraft, true);
      return `rev_${id}`;
    }).then((result) => result ?? `rev_${id}`)
  );
}

/** Note, reference and receipts are the only things that change without a correction. */
export async function annotateTransaction(
  db: Database,
  opId: string,
  id: string,
  changes: { note: string; referenceNo: string; images?: StagedImage[] }
): Promise<void> {
  await runOperation(db, opId, 'transaction.annotate', async (tx, op) => {
    const row = await tx.first<{ note: string | null; reference_no: string | null; updated_at: number }>(
      'SELECT note, reference_no, updated_at FROM transactions WHERE id = ?',
      [id]
    );
    if (!row) throw new Error('Transaction not found');
    const note = changes.note.trim() || null;
    const referenceNo = changes.referenceNo.trim() || null;
    op.refs.add(id);
    if (note !== row.note || referenceNo !== row.reference_no) {
      const now = Date.now();
      await tx.run('UPDATE transactions SET note = ?, reference_no = ?, updated_at = ? WHERE id = ?', [note, referenceNo, now, id]);
      op.patches.push({
        path: `transactions/${id}`,
        base: { note: row.note, referenceNo: row.reference_no, updatedAt: row.updated_at },
        set: { note, referenceNo, updatedAt: now },
      });
    }
    if (changes.images?.length) await addAttachments(tx, op, 'transaction', id, changes.images);
  });
}

export type RemoteTransactionDoc = {
  id: string;
  type: TransactionType;
  txnDate: LocalDate;
  currency: string;
  deviceId: string;
  opId: string;
  createdAt: number;
  updatedAt: number;
  rev: number;
  reversesId?: string;
  replacesId?: string;
  loanId?: string;
  voucherNo?: string;
  referenceNo?: string;
  note?: string;
  lines: { a: string; m: number; l: string | null }[];
};

/** Stores a transaction from the server, or its newer note. The balance is checked by the database again. */
export async function insertRemoteTransaction(tx: Writer, doc: RemoteTransactionDoc): Promise<void> {
  const local = await tx.first<{ rev: number }>('SELECT rev FROM transactions WHERE id = ?', [doc.id]);
  if (local) {
    if (local.rev >= doc.rev) return;
    await tx.run("UPDATE transactions SET note = ?, reference_no = ?, updated_at = ?, rev = ?, sync_state = 'synced' WHERE id = ?", [
      doc.note ?? null, doc.referenceNo ?? null, doc.updatedAt, doc.rev, doc.id,
    ]);
    return;
  }
  await tx.run(
    `INSERT INTO transactions (id, type, txn_date, currency, reverses_id, replaces_id, loan_id, voucher_no, reference_no, note,
                               device_id, op_id, created_at, updated_at, rev, sync_state)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
    [
      doc.id, doc.type, doc.txnDate, doc.currency, doc.reversesId ?? null, doc.replacesId ?? null, doc.loanId ?? null,
      doc.voucherNo ?? null, doc.referenceNo ?? null, doc.note ?? null, doc.deviceId, doc.opId, doc.createdAt, doc.updatedAt, doc.rev,
    ]
  );
  for (const [index, line] of doc.lines.entries()) {
    await tx.run('INSERT INTO entries (transaction_id, line_no, ledger_account_id, amount_minor, loan_id) VALUES (?, ?, ?, ?, ?)', [
      doc.id, index, line.a, line.m, line.l,
    ]);
  }
  await tx.run('UPDATE transactions SET sealed = 1 WHERE id = ?', [doc.id]);
}
