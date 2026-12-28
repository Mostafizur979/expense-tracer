import type { Database } from '../database';
import { patchEntity, runOperation } from '../operation';
import { query } from '../query';
import { addAttachments, type StagedImage } from './attachments';

export type ProfileRow = { full_name: string; phone: string | null };

export const profile = query<ProfileRow>(['user_profile'], "SELECT full_name, phone FROM user_profile WHERE id = 'main'");

export const updateProfile = (db: Database, opId: string, input: { fullName: string; phone: string }) =>
  runOperation(db, opId, 'profile.update', (tx, op) =>
    patchEntity(tx, op, 'user_profile', 'main', { full_name: input.fullName.trim(), phone: input.phone.trim() || null })
  );

/** The new photo replaces earlier ones. */
export const setProfilePhoto = (db: Database, opId: string, image: StagedImage) =>
  runOperation(db, opId, 'profile.photo', async (tx, op) => {
    const old = await tx.all<{ id: string }>("SELECT id FROM attachments WHERE owner_type = 'profile' AND deleted_at IS NULL");
    for (const { id } of old) await patchEntity(tx, op, 'attachments', id, { deleted_at: Date.now() });
    await addAttachments(tx, op, 'profile', 'main', [image]);
  });
