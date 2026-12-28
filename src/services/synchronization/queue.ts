import type { Reader, Writer } from '@/database/database';
import { type DocCreate, type DocPatch, type Fields, SYNCED, type SyncedTable } from '@/database/operation';

export type QueuedOperation = {
  seq: number;
  opId: string;
  kind: string;
  state: 'pending' | 'in_flight' | 'blocked';
  creates: DocCreate[];
  patches: DocPatch[];
  refs: string[];
};

type Row = { seq: number; op_id: string; kind: string; state: QueuedOperation['state']; payload: string; refs: string };

/** Everything the server has not confirmed yet, in order. */
export async function unsent(db: Reader): Promise<QueuedOperation[]> {
  const rows = await db.all<Row>("SELECT seq, op_id, kind, state, payload, refs FROM outbox WHERE state <> 'done' ORDER BY seq");
  return rows.map(({ op_id, payload, refs, ...row }) => ({
    ...row,
    opId: op_id,
    refs: JSON.parse(refs) as string[],
    ...(JSON.parse(payload) as { creates: DocCreate[]; patches: DocPatch[] }),
  }));
}

export const finish = (tx: Writer, seq: number, note: string | null = null) =>
  tx.run("UPDATE outbox SET state = 'done', completed_at = ?, last_error = ? WHERE seq = ?", [Date.now(), note, seq]);

const TABLES: Record<string, SyncedTable | 'transactions'> = {
  transactions: 'transactions',
  ...Object.fromEntries(Object.entries(SYNCED).map(([table, { collection }]) => [collection, table as SyncedTable])),
};

export function locate(path: string) {
  const [collection, id] = path.split('/');
  return { table: TABLES[collection], id };
}

export async function markSynced(tx: Writer, creates: readonly DocCreate[]): Promise<void> {
  for (const { path } of creates) {
    const { table, id } = locate(path);
    if (table === 'transactions') await tx.run("UPDATE transactions SET sync_state = 'synced' WHERE id = ?", [id]);
  }
}

export const withoutNulls = (data: Fields): Fields => Object.fromEntries(Object.entries(data).filter(([, value]) => value !== null));
