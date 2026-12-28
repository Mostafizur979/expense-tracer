import type { Database } from '@/database/database';
import type { DocPatch, Fields } from '@/database/operation';

import { finish, locate, markSynced, type QueuedOperation, unsent, withoutNulls } from './queue';
import { DELETION, DeletionInProgress, HEAD, type Remote, RemoteError, SCHEMA_VERSION } from './remote';

/** The server has changed since the last pull. Pulling merges the change; then the operation is sent again. */
export class SyncConflict extends Error {
  constructor(readonly path: string) {
    super(`Changed on another device: ${path}`);
    this.name = 'SyncConflict';
  }
}

type Revisions = ReadonlyMap<string, number>;

export async function ensureHead(db: Database, remote: Remote): Promise<void> {
  if (await remote.read(DELETION)) throw new DeletionInProgress();
  if (await remote.read(HEAD)) return;
  // This device has synced before, so the account's records were deleted elsewhere. Sending would bring back remains.
  if (await db.first("SELECT 1 AS found FROM sync_kv WHERE key = 'last_synced_at'")) throw new RemoteError('sign_in', 'records deleted');
  await remote.transact(async (tx) => {
    if (!(await tx.get(HEAD))) tx.set(HEAD, { seq: 0, schemaVersion: SCHEMA_VERSION });
  });
}

/**
 * Applies one operation with its receipt and returns the new revision of each written document, or
 * null if the receipt shows that it was applied before. `known` holds the revisions this device has seen.
 */
function apply(remote: Remote, op: QueuedOperation, known: Revisions, deviceId: string): Promise<Revisions | null> {
  return remote.transact(async (tx) => {
    if (await tx.get(`ops/${op.opId}`)) return null;
    const head = (await tx.get(HEAD))!;
    const current = new Map<string, Fields | null>();
    for (const path of new Set([...op.creates, ...op.patches].map((w) => w.path))) current.set(path, await tx.get(path));

    const seq = (head.seq as number) + 1;
    const stamp = { seq, opId: op.opId, v: SCHEMA_VERSION };
    const writes = new Map<string, Fields>();
    for (const { path, data, ifAbsent } of op.creates) {
      if (!current.get(path)) writes.set(path, { ...data, rev: 1, ...stamp });
      else if (!ifAbsent) throw new SyncConflict(path);
    }
    for (const { path, set } of op.patches) {
      const own = writes.get(path);
      const existing = own ?? current.get(path);
      if (!existing || (!own && existing.rev !== known.get(path))) throw new SyncConflict(path);
      const rev = own ? own.rev : (existing.rev as number) + 1;
      writes.set(path, withoutNulls({ ...existing, ...set, rev, ...stamp }));
    }

    for (const [path, data] of writes) tx.set(path, data);
    tx.set(`ops/${op.opId}`, { opId: op.opId, seq, deviceId, at: Date.now() });
    tx.set(HEAD, { ...head, seq });
    return new Map([...writes].map(([path, data]) => [path, data.rev as number]));
  });
}

async function knownRevisions(db: Database, patches: readonly DocPatch[]): Promise<Revisions> {
  const revisions = new Map<string, number>();
  for (const { path } of patches) {
    const { table, id } = locate(path);
    const row = await db.first<{ rev: number }>(`SELECT rev FROM ${table} WHERE id = ?`, [id]);
    if (row) revisions.set(path, row.rev);
  }
  return revisions;
}

/**
 * An operation that was being sent when the app stopped or the reply got lost may or may not have
 * arrived. Its receipt tells. This must happen before pulling: otherwise the operation's own change
 * would look like one from another device.
 */
export async function recoverInterrupted(db: Database, remote: Remote): Promise<void> {
  for (const op of (await unsent(db)).filter((o) => o.state === 'in_flight')) {
    const arrived = await remote.read(`ops/${op.opId}`);
    await db.write(async (tx) => {
      if (!arrived) return tx.run("UPDATE outbox SET state = 'pending' WHERE seq = ?", [op.seq]);
      await markSynced(tx, op.creates);
      await finish(tx, op.seq);
    });
  }
}

/**
 * Sends waiting operations in order and returns how many were sent. An operation the server refuses is
 * set aside together with later ones that refer to the same records; the others continue.
 */
export async function push(db: Database, remote: Remote): Promise<number> {
  const device = await db.first<{ value: string }>("SELECT value FROM sync_kv WHERE key = 'device_id'");
  const held = new Set<string>();
  let sent = 0;
  let last = 0;
  for (;;) {
    const op = (await unsent(db)).find((o) => o.seq > last);
    if (!op) return sent;
    last = op.seq;
    if (op.state === 'blocked' || op.refs.some((ref) => held.has(ref))) {
      op.refs.forEach((ref) => held.add(ref));
      continue;
    }
    const known = await knownRevisions(db, op.patches);
    await db.write((tx) => tx.run("UPDATE outbox SET state = 'in_flight', attempts = attempts + 1 WHERE seq = ?", [op.seq]));
    let written: Revisions | null;
    try {
      written = await apply(remote, op, known, device?.value ?? 'unknown');
    } catch (error) {
      if (error instanceof RemoteError && error.kind === 'denied') {
        const message = error.message.slice(0, 300);
        await db.write((tx) => tx.run("UPDATE outbox SET state = 'blocked', last_error = ? WHERE seq = ?", [message, op.seq]));
        op.refs.forEach((ref) => held.add(ref));
        continue;
      }
      if (error instanceof SyncConflict) {
        // Nothing was written, so there is nothing to recover.
        await db.write((tx) => tx.run("UPDATE outbox SET state = 'pending' WHERE seq = ?", [op.seq]));
      }
      throw error;
    }
    await db.write(async (tx) => {
      for (const [path, rev] of written ?? []) {
        const { table, id } = locate(path);
        await tx.run(`UPDATE ${table} SET rev = ? WHERE id = ?`, [rev, id]);
      }
      await markSynced(tx, op.creates);
      await finish(tx, op.seq);
    });
    sent++;
  }
}

export const retryBlocked = (db: Database) =>
  db.write((tx) => tx.run("UPDATE outbox SET state = 'pending', last_error = NULL WHERE state = 'blocked'"));
