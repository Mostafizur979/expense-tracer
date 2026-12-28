import type { Database, Writer } from '../database';
import { createEntity, type Operation, patchEntity, runOperation } from '../operation';
import { query } from '../query';

/** An image already resized and copied into the app's folder. `fileName` is relative, because iOS moves the folder. */
export type StagedImage = { id: string; fileName: string; mimeType: 'image/jpeg'; byteSize: number; sha256: string };

export type AttachmentOwner = 'transaction' | 'loan' | 'contact' | 'profile';
export const MAX_IMAGES = 5;

export async function addAttachments(tx: Writer, op: Operation, ownerType: AttachmentOwner, ownerId: string, images: readonly StagedImage[]) {
  for (const image of images) {
    await createEntity(tx, op, 'attachments', {
      id: image.id,
      owner_type: ownerType,
      owner_id: ownerId,
      mime_type: image.mimeType,
      byte_size: image.byteSize,
      sha256: image.sha256,
      local_path: image.fileName,
      created_at: Date.now(),
    });
  }
}

export type AttachmentRow = { id: string; local_path: string | null };

/** Includes images of earlier versions, because an edited transaction gets a new ID. */
export const transactionImages = (id: string) =>
  query<AttachmentRow>(
    ['attachments', 'transactions'],
    `WITH RECURSIVE chain (id) AS (
       SELECT ? UNION SELECT t.replaces_id FROM transactions t JOIN chain c ON c.id = t.id WHERE t.replaces_id IS NOT NULL
     )
     SELECT id, local_path FROM attachments
      WHERE owner_type = 'transaction' AND owner_id IN (SELECT id FROM chain) AND deleted_at IS NULL
      ORDER BY created_at, id`,
    [id]
  );

export const profileImage = query<AttachmentRow>(
  ['attachments'],
  `SELECT id, local_path FROM attachments WHERE owner_type = 'profile' AND deleted_at IS NULL ORDER BY created_at DESC, id LIMIT 1`
);

export const removeAttachment = (db: Database, opId: string, id: string) =>
  runOperation(db, opId, 'attachment.remove', (tx, op) => patchEntity(tx, op, 'attachments', id, { deleted_at: Date.now() }));
