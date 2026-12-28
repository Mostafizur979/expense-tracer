import { randomUUID } from 'expo-crypto';
import { z } from 'zod';

import type { Database, SqlValue, Writer } from '@/database/database';
import { enqueue, type Fields, insertRow, newOperation, patchEntity, snake, SYNCED, type SyncedTable } from '@/database/operation';
import { insertRemoteTransaction, type RemoteTransactionDoc } from '@/database/repositories/transactions';
import { isLocalDate } from '@/domain/dates';
import { type Line, MAX_LINES, type TransactionType, TRANSACTION_TYPES } from '@/domain/ledger';
import { MAX_MINOR } from '@/domain/money';

import { finish, type QueuedOperation, unsent, withoutNulls } from './queue';
import { HEAD, type Remote, SCHEMA_VERSION, UpdateRequired } from './remote';

export const PAGE = 200;
const id = z.string().min(1).max(200);
const instant = z.number().int().nonnegative();

/** The server is not trusted blindly: a damaged document must never reach the ledger. */
const transactionDoc = z.object({
  id,
  type: z.enum(TRANSACTION_TYPES),
  txnDate: z.string().refine(isLocalDate),
  currency: z.string().length(3),
  deviceId: z.string(),
  opId: z.string(),
  createdAt: instant,
  updatedAt: instant,
  rev: z.number().int().positive(),
  reversesId: id.optional(),
  replacesId: id.optional(),
  loanId: id.optional(),
  voucherNo: z.string().optional(),
  referenceNo: z.string().optional(),
  note: z.string().optional(),
  lines: z
    .array(z.object({ a: id, m: z.number().int().min(-MAX_MINOR).max(MAX_MINOR), l: id.nullable() }))
    .min(2)
    .max(MAX_LINES)
    .refine((lines) => lines.reduce((sum, l) => sum + l.m, 0) === 0, 'not balanced'),
});

const entityDoc = z.looseObject({ id, rev: z.number().int().positive() });

/** What the user wanted when another device was faster. Null lines mean "delete". */
export type SupersededEdit = {
  /** The transaction both devices corrected. */
  originalId: string;
  wanted: {
    type: Exclude<TransactionType, 'reversal'>;
    date: string;
    lines: Line[];
    note: string | null;
    referenceNo: string | null;
    loanId: string | null;
  } | null;
};

type Issue = { kind: 'superseded_edit' | 'field_overwritten' | 'invalid_remote'; entity: string; entityId: string; mine?: unknown; theirs?: unknown };

const report = (tx: Writer, issue: Issue) =>
  insertRow(tx, 'sync_conflicts', {
    id: randomUUID(),
    kind: issue.kind,
    entity: issue.entity,
    entity_id: issue.entityId,
    mine: issue.mine === undefined ? null : JSON.stringify(issue.mine),
    theirs: issue.theirs === undefined ? null : JSON.stringify(issue.theirs),
    created_at: Date.now(),
  });

/** Bookkeeping fields. Two devices always differ in them, which is not a conflict. */
const QUIET = new Set(['updatedAt']);

/**
 * Lays this device's unsent changes over the server's version, field by field. Where both changed the
 * same field, this device arrives later and wins, and the value it replaces is kept for the user to see.
 */
async function overlay(tx: Writer, path: string, remote: Fields, queue: QueuedOperation[]): Promise<Fields> {
  let merged = { ...remote };
  for (const op of queue) {
    let changed = false;
    for (const patch of op.patches.filter((p) => p.path === path)) {
      for (const [field, wanted] of Object.entries(patch.set)) {
        const theirs = merged[field] ?? null;
        const base = patch.base[field] ?? null;
        if (theirs !== base && theirs !== wanted && !QUIET.has(field)) {
          const [entity, entityId] = path.split('/');
          await report(tx, { kind: 'field_overwritten', entity, entityId, mine: { [field]: wanted }, theirs: { [field]: theirs } });
        }
        // The user's change is now based on what the server has, so it is reported only once.
        patch.base[field] = theirs;
        changed = true;
      }
      merged = withoutNulls({ ...merged, ...patch.set });
    }
    if (changed) {
      await tx.run('UPDATE outbox SET payload = ? WHERE seq = ?', [JSON.stringify({ creates: op.creates, patches: op.patches }), op.seq]);
    }
  }
  return merged;
}

/**
 * Records with a fixed ID, such as a month's budget, can be created on two devices. The later one becomes a
 * change of the record that is already there, and follows the rules for changes from then on.
 */
function joinCreation(path: string, queue: QueuedOperation[]): void {
  for (const op of queue) {
    const index = op.creates.findIndex((c) => c.path === path && !c.ifAbsent);
    if (index < 0) continue;
    const [{ data }] = op.creates.splice(index, 1);
    const { id: _, createdAt: __, ...set } = data;
    op.patches.unshift({ path, base: {}, set });
  }
}

async function applyEntity(tx: Writer, table: SyncedTable, data: Fields, queue: QueuedOperation[]): Promise<void> {
  const { id: rowId, rev } = entityDoc.parse(data);
  const local = await tx.first<{ rev: number }>(`SELECT rev FROM ${table} WHERE id = ?`, [rowId]);
  if (local && local.rev >= rev) return;

  const path = `${SYNCED[table].collection}/${rowId}`;
  if (local?.rev === 0) joinCreation(path, queue);
  const doc = await overlay(tx, path, data, queue);
  const columns: readonly string[] = SYNCED[table].columns;
  const row: Record<string, SqlValue> = { rev };
  for (const [key, value] of Object.entries(doc)) {
    if (columns.includes(snake(key))) row[snake(key)] = z.union([z.string(), z.number()]).parse(value);
  }
  if (!local) {
    // The file belongs to another device, which uploads it.
    return insertRow(tx, table, table === 'attachments' ? { ...row, upload_state: 'uploaded' } : row);
  }
  // A field missing from the document has been cleared.
  const names = columns.filter((c) => c !== 'id');
  const values = names.map((c) => row[c] ?? null);
  await tx.run(`UPDATE ${table} SET ${names.map((c) => `${c} = ?`).join(', ')}, rev = ? WHERE id = ?`, [...values, rev, rowId]);
}

async function applyTransaction(tx: Writer, data: Fields, queue: QueuedOperation[]): Promise<void> {
  const doc = transactionDoc.parse(data);
  const merged = transactionDoc.parse(await overlay(tx, `transactions/${doc.id}`, doc, queue));
  await insertRemoteTransaction(tx, merged as RemoteTransactionDoc);
}

type StoredTransaction = {
  id: string;
  type: Exclude<TransactionType, 'reversal'>;
  txn_date: string;
  note: string | null;
  reference_no: string | null;
  loan_id: string | null;
};

/** The latest version that descends from `originalId`, as this device sees it. Null when it was deleted. */
async function latestVersion(tx: Writer, originalId: string): Promise<StoredTransaction | null> {
  return tx.first<StoredTransaction>(
    `WITH RECURSIVE newer (id) AS (SELECT ? UNION SELECT t.id FROM transactions t JOIN newer n ON t.replaces_id = n.id)
     SELECT id, type, txn_date, note, reference_no, loan_id FROM v_live_transactions WHERE id IN (SELECT id FROM newer) LIMIT 1`,
    [originalId]
  );
}

/**
 * Another device corrected the same transaction first. This device's correction, and everything built on
 * it, is taken back, and what the user wanted is kept as a question. Nothing is counted twice or lost.
 */
async function giveWay(tx: Writer, originalId: string, mine: QueuedOperation, queue: QueuedOperation[]): Promise<void> {
  const latest = await latestVersion(tx, originalId);
  let wanted: SupersededEdit['wanted'] = null;
  if (latest) {
    const lines = await tx.all<{ a: string; m: number; l: string | null }>(
      'SELECT ledger_account_id AS a, amount_minor AS m, loan_id AS l FROM entries WHERE transaction_id = ? ORDER BY line_no',
      [latest.id]
    );
    wanted = {
      type: latest.type, date: latest.txn_date, note: latest.note, referenceNo: latest.reference_no, loanId: latest.loan_id,
      lines: lines.map((l) => ({ accountId: l.a, amount: l.m as Line['amount'], ...(l.l && { loanId: l.l }) })),
    };
  }

  const gone = new Set<string>();
  const undone: QueuedOperation[] = [];
  for (const op of queue) {
    if (op !== mine && !op.refs.some((ref) => gone.has(ref))) continue;
    undone.push(op);
    for (const { path } of op.creates) gone.add(path.split('/')[1]);
  }
  // Newest first, because later rows refer to earlier ones.
  for (const op of undone.reverse()) {
    for (const { path } of [...op.creates].reverse()) {
      const [collection, rowId] = path.split('/');
      if (collection === 'transactions') {
        await tx.run("UPDATE transactions SET sync_state = 'rejected' WHERE id = ?", [rowId]);
        await tx.run('DELETE FROM transactions WHERE id = ?', [rowId]);
      } else if (collection === 'attachments') {
        await tx.run('DELETE FROM attachments WHERE id = ?', [rowId]);
      }
    }
    await finish(tx, op.seq, 'superseded');
    queue.splice(queue.indexOf(op), 1);
  }
  await report(tx, { kind: 'superseded_edit', entity: 'transactions', entityId: originalId, mine: { originalId, wanted } satisfies SupersededEdit });
}

/** Looks for corrections in this page that collide with unsent ones, before anything of the page is stored. */
async function resolveCorrections(tx: Writer, docs: readonly Fields[], queue: QueuedOperation[]): Promise<void> {
  for (const doc of docs) {
    if (doc.type !== 'reversal' || typeof doc.reversesId !== 'string') continue;
    const mine = queue.find((op) => op.creates.some((c) => c.path === `transactions/${String(doc.id)}`));
    if (!mine || mine.opId === doc.opId) continue;
    await giveWay(tx, doc.reversesId, mine, queue);
  }
}

/** Both devices deleted the same record: they agree, so there is nothing to ask. */
async function dropAgreements(tx: Writer): Promise<void> {
  const rows = await tx.all<{ id: string; mine: string }>("SELECT id, mine FROM sync_conflicts WHERE kind = 'superseded_edit' AND resolved_at IS NULL");
  for (const row of rows) {
    const { originalId, wanted } = JSON.parse(row.mine) as SupersededEdit;
    if (wanted || (await latestVersion(tx, originalId))) continue;
    await tx.run('UPDATE sync_conflicts SET resolved_at = ? WHERE id = ?', [Date.now(), row.id]);
  }
}

const parentsOf = (doc: Fields) => [doc.reversesId, doc.replacesId].filter((p): p is string => typeof p === 'string');

/**
 * Originals before their corrections. A new note moves the original to the end of the change stream, so
 * its correction can arrive first. Missing originals are fetched directly.
 */
async function withParentsFirst(db: Database, remote: Remote, docs: readonly Fields[]): Promise<Fields[]> {
  const byId = new Map(docs.map((d) => [String(d.id), d]));
  const queue = [...docs];
  for (let doc = queue.shift(); doc; doc = queue.shift()) {
    for (const parent of parentsOf(doc)) {
      if (byId.has(parent) || (await db.first('SELECT 1 AS found FROM transactions WHERE id = ?', [parent]))) continue;
      const fetched = await remote.read(`transactions/${parent}`);
      if (!fetched) continue;
      byId.set(parent, fetched);
      queue.push(fetched);
    }
  }
  const ordered: Fields[] = [];
  const placed = new Set<string>();
  const place = (doc: Fields) => {
    if (placed.has(String(doc.id))) return;
    placed.add(String(doc.id));
    for (const parent of parentsOf(doc)) if (byId.has(parent)) place(byId.get(parent)!);
    ordered.push(doc);
  };
  byId.forEach(place);
  return ordered;
}

/** Deleted here, used there: it comes back as archived, so no record points to something missing. */
async function restoreUsed(tx: Writer): Promise<void> {
  const op = newOperation(randomUUID(), 'account.restore_used');
  const accounts = await tx.all<{ id: string }>(
    'SELECT id FROM ledger_accounts a WHERE deleted_at IS NOT NULL AND EXISTS (SELECT 1 FROM entries WHERE ledger_account_id = a.id)'
  );
  const contacts = await tx.all<{ id: string }>(
    'SELECT id FROM contacts c WHERE deleted_at IS NOT NULL AND EXISTS (SELECT 1 FROM loans WHERE contact_id = c.id)'
  );
  const change = { deleted_at: null, archived_at: Date.now() };
  for (const row of accounts) await patchEntity(tx, op, 'ledger_accounts', row.id, change);
  for (const row of contacts) await patchEntity(tx, op, 'contacts', row.id, change);
  await enqueue(tx, op);
}

const setKey = (tx: Writer, key: string, value: string) =>
  tx.run('INSERT INTO sync_kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);

const getNumber = async (db: Database, key: string) =>
  Number((await db.first<{ value: string }>('SELECT value FROM sync_kv WHERE key = ?', [key]))?.value ?? 0);

/**
 * One operation's documents share a number, so a page must not end in the middle of one: the rest would
 * never be fetched. An operation larger than a page is fetched again with a larger page.
 */
async function fetchPage(remote: Remote, collection: string, after: number, size: number): Promise<Fields[]> {
  const docs = await remote.changesAfter(collection, after, size);
  if (docs.length < size) return docs;
  const last = docs.at(-1)!.seq;
  const complete = docs.filter((d) => d.seq !== last);
  return complete.length > 0 ? complete : fetchPage(remote, collection, after, size * 2);
}

/** What a record refers to comes first. */
const ORDER = [...Object.keys(SYNCED), 'transactions'] as (SyncedTable | 'transactions')[];

/** Fetches what other devices changed. Applying the same change twice has no effect. Returns how many were applied. */
export async function pull(db: Database, remote: Remote, onProgress?: (applied: number) => void, pageSize = PAGE): Promise<number> {
  const head = await remote.read(HEAD);
  if (!head) return 0;
  if ((head.schemaVersion as number) > SCHEMA_VERSION) throw new UpdateRequired();
  const target = head.seq as number;
  if ((await getNumber(db, 'cursor')) === target) return 0;

  let applied = 0;
  for (const table of ORDER) {
    const collection = table === 'transactions' ? table : SYNCED[table].collection;
    const key = `cursor.${collection}`;
    for (;;) {
      const page = await fetchPage(remote, collection, await getNumber(db, key), pageSize);
      // Anything newer waits for the next round. It may refer to records whose turn has already passed.
      const docs = page.filter((d) => (d.seq as number) <= target);
      if (docs.length === 0) break;
      const ordered = table === 'transactions' ? await withParentsFirst(db, remote, docs) : docs;
      await db.write(async (tx) => {
        const queue = await unsent(tx);
        if (table === 'transactions') await resolveCorrections(tx, ordered, queue);
        for (const doc of ordered) {
          const error = await tx.attempt(() => (table === 'transactions' ? applyTransaction(tx, doc, queue) : applyEntity(tx, table, doc, queue)));
          if (error) {
            await report(tx, { kind: 'invalid_remote', entity: collection, entityId: String(doc.id), theirs: { doc, reason: error.message.slice(0, 300) } });
          }
        }
        await setKey(tx, key, String(docs.at(-1)!.seq));
      });
      applied += docs.length;
      onProgress?.(applied);
      if (docs.length < page.length) break;
    }
  }
  await db.write(async (tx) => {
    await restoreUsed(tx);
    await dropAgreements(tx);
    await setKey(tx, 'cursor', String(target));
  });
  return applied;
}
