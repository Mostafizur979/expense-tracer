import { randomUUID } from 'expo-crypto';
import { useState } from 'react';

import type { Option } from '@/components/forms/select-field';
import type { Database } from '@/database/database';
import { type AttachmentRow, removeAttachment, type StagedImage, transactionImages } from '@/database/repositories/attachments';
import { type HistoryRow, readHistory } from '@/database/repositories/history';
import type { AccountRow } from '@/database/repositories/ledger-accounts';
import { annotateTransaction, type Confirmed, type Draft, postTransaction, type PostResult } from '@/database/repositories/transactions';
import { useMoney, useName } from '@/i18n';
import { useLive } from '@/store/use-live';

/** Accounts for a picker. An archived one appears only while an old transaction still uses it. */
export function useAccountOptions(accounts: readonly AccountRow[], keep: readonly (string | null)[] = []): Option<string>[] {
  const money = useMoney();
  const name = useName();
  return accounts
    .filter((a) => !a.archived_at || keep.includes(a.id))
    .map((a) => ({ value: a.id, label: name(a.name), detail: money(a.balance_minor), icon: a.icon, color: a.color }));
}

/** Receipts of a form: saved ones, new ones, and those to remove when saving. */
export function useReceipts(editId: string | undefined) {
  const saved = useLive(transactionImages(editId ?? '')).rows ?? [];
  const [staged, setStaged] = useState<StagedImage[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const existing: AttachmentRow[] = saved.filter((i) => !removed.includes(i.id));
  return {
    staged,
    removed,
    field: { existing, staged, onStaged: setStaged, onRemoveExisting: (id: string) => setRemoved((old) => [...old, id]) },
  };
}

type Save = Omit<Draft, 'images' | 'confirmed' | 'replaces'>;

const amounts = (lines: readonly { accountId: string; amount: number }[]) =>
  JSON.stringify(lines.map((l) => [l.accountId, l.amount]).sort());

/** Changes only the note and receipts in place when nothing financial changed; otherwise posts, or corrects `original`. */
export async function saveEntry(
  db: Database,
  draft: Save,
  original: HistoryRow | undefined,
  receipts: { staged: StagedImage[]; removed: string[] },
  confirmed: Confirmed
): Promise<PostResult> {
  let result: PostResult;
  if (original && original.txn_date === draft.date && amounts(readHistory(original).lines) === amounts(draft.lines)) {
    const changes = { note: draft.note ?? '', referenceNo: draft.referenceNo ?? '', images: receipts.staged };
    await annotateTransaction(db, draft.opId, original.id, changes);
    result = { ok: true, id: original.id };
  } else {
    result = await postTransaction(db, { ...draft, images: receipts.staged, replaces: original?.id, confirmed });
  }
  if (result.ok) for (const id of receipts.removed) await removeAttachment(db, randomUUID(), id);
  return result;
}
