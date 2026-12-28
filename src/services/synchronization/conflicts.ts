import type { Database } from '@/database/database';
import { query, runQuery } from '@/database/query';
import { type HistoryRow, versionsOf } from '@/database/repositories/history';
import { type Confirmed, deleteTransaction, postTransaction, type PostResult } from '@/database/repositories/transactions';
import type { LocalDate } from '@/domain/dates';

import type { SupersededEdit } from './pull';

export type ConflictRow = {
  id: string;
  kind: 'superseded_edit' | 'field_overwritten' | 'invalid_remote';
  entity: string;
  entity_id: string;
  mine: string | null;
  theirs: string | null;
  created_at: number;
};

export const conflicts = query<ConflictRow>(
  ['sync_conflicts'],
  'SELECT id, kind, entity, entity_id, mine, theirs, created_at FROM sync_conflicts WHERE resolved_at IS NULL ORDER BY created_at, id'
);

export const dismissConflict = (db: Database, id: string) =>
  db.write((tx) => tx.run('UPDATE sync_conflicts SET resolved_at = ? WHERE id = ?', [Date.now(), id]));

export const readSuperseded = (row: ConflictRow) => JSON.parse(row.mine!) as SupersededEdit;

/** The version that counts now, or null when the other device deleted it. */
export async function currentVersion(db: Database, originalId: string): Promise<HistoryRow | null> {
  return (await runQuery(db, versionsOf(originalId))).find((v) => !v.reversed_by) ?? null;
}

/** Applies what the user wanted as a normal correction on top of the other device's version. */
export async function keepMine(db: Database, opId: string, row: ConflictRow, confirmed: Confirmed = {}): Promise<PostResult> {
  const { originalId, wanted } = readSuperseded(row);
  const current = await currentVersion(db, originalId);
  let result: PostResult;
  if (wanted) {
    result = await postTransaction(db, {
      opId,
      type: wanted.type,
      date: wanted.date as LocalDate,
      lines: wanted.lines,
      note: wanted.note ?? undefined,
      referenceNo: wanted.referenceNo ?? undefined,
      loanId: wanted.loanId ?? undefined,
      replaces: current?.id,
      confirmed: { ...confirmed, duplicate: true },
    });
  } else if (current) {
    result = await deleteTransaction(db, opId, current.id, confirmed);
  } else {
    result = { ok: true, id: originalId };
  }
  if (result.ok) await dismissConflict(db, row.id);
  return result;
}
