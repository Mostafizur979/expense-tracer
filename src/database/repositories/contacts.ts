import { randomUUID } from 'expo-crypto';

import type { Minor } from '@/domain/money';

import type { Database, Writer } from '../database';
import { createEntity, type Operation, patchEntity, runOperation } from '../operation';
import { query } from '../query';
import { addAttachments, type StagedImage } from './attachments';

export type ContactInput = { fullName: string; phone: string; email: string; address: string; notes: string };

export type ContactRow = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  archived_at: number | null;
  photo_id: string | null;
  photo: string | null;
  /** Still to come back to me. */
  receivable: Minor;
  /** Still to be paid by me. */
  payable: Minor;
  loans: number;
};

const TABLES = ['contacts', 'loans', 'entries', 'transactions', 'attachments'];
const SQL = `SELECT c.*,
    (SELECT i.id FROM attachments i WHERE i.owner_type = 'contact' AND i.owner_id = c.id AND i.deleted_at IS NULL ORDER BY i.created_at DESC, i.id LIMIT 1) AS photo_id,
    (SELECT i.local_path FROM attachments i WHERE i.owner_type = 'contact' AND i.owner_id = c.id AND i.deleted_at IS NULL ORDER BY i.created_at DESC, i.id LIMIT 1) AS photo,
    ifnull((SELECT sum(l.outstanding_minor) FROM v_loans l WHERE l.contact_id = c.id AND l.direction = 'provided'), 0) AS receivable,
    ifnull((SELECT sum(l.outstanding_minor) FROM v_loans l WHERE l.contact_id = c.id AND l.direction = 'received'), 0) AS payable,
    (SELECT count(*) FROM v_loans l WHERE l.contact_id = c.id AND l.principal_minor > 0) AS loans
  FROM contacts c WHERE c.deleted_at IS NULL`;

export const allContacts = query<ContactRow>(TABLES, `${SQL} ORDER BY c.archived_at IS NOT NULL, c.full_name COLLATE NOCASE, c.id`);
export const contactById = (id: string) => query<ContactRow>(TABLES, `${SQL} AND c.id = ?`, [id]);

const columns = (input: ContactInput) => ({
  full_name: input.fullName.trim(),
  phone: input.phone.trim() || null,
  email: input.email.trim() || null,
  address: input.address.trim() || null,
  notes: input.notes.trim() || null,
});

export async function insertContact(tx: Writer, op: Operation, input: ContactInput): Promise<string> {
  const id = randomUUID();
  const now = Date.now();
  await createEntity(tx, op, 'contacts', { id, ...columns(input), created_at: now, updated_at: now });
  return id;
}

async function setPhoto(tx: Writer, op: Operation, id: string, image: StagedImage | null): Promise<void> {
  if (!image) return;
  const old = await tx.all<{ id: string }>("SELECT id FROM attachments WHERE owner_type = 'contact' AND owner_id = ? AND deleted_at IS NULL", [id]);
  for (const row of old) await patchEntity(tx, op, 'attachments', row.id, { deleted_at: Date.now() });
  await addAttachments(tx, op, 'contact', id, [image]);
}

export const createContact = (db: Database, opId: string, input: ContactInput, photo: StagedImage | null = null) =>
  runOperation(db, opId, 'contact.create', async (tx, op) => {
    const id = await insertContact(tx, op, input);
    await setPhoto(tx, op, id, photo);
    return id;
  });

export const updateContact = (db: Database, opId: string, id: string, input: ContactInput, photo: StagedImage | null = null) =>
  runOperation(db, opId, 'contact.update', async (tx, op) => {
    await patchEntity(tx, op, 'contacts', id, columns(input));
    await setPhoto(tx, op, id, photo);
  });

export const setContactArchived = (db: Database, opId: string, id: string, archived: boolean) =>
  runOperation(db, opId, archived ? 'contact.archive' : 'contact.restore', (tx, op) =>
    patchEntity(tx, op, 'contacts', id, { archived_at: archived ? Date.now() : null })
  );

/** False when the contact has loans, also cancelled ones. Offer to archive instead. */
export async function deleteContact(db: Database, opId: string, id: string): Promise<boolean> {
  const done = await runOperation(db, opId, 'contact.delete', async (tx, op) => {
    if (await tx.first('SELECT 1 AS used FROM loans WHERE contact_id = ? LIMIT 1', [id])) return false;
    await patchEntity(tx, op, 'contacts', id, { deleted_at: Date.now() });
    return true;
  });
  return done ?? true;
}
