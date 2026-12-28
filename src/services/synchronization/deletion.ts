import { SYNCED } from '@/database/operation';

import { DELETION, HEAD } from './remote';

/** What deleting an account needs from the server. Paths are relative to the user's documents. */
export interface Eraser {
  create(path: string): Promise<void>;
  /** IDs of some documents of a collection, or none when it is empty. */
  some(collection: string): Promise<string[]>;
  removeAll(paths: readonly string[]): Promise<void>;
  /** Succeeds when the file does not exist afterwards. */
  removeImage(id: string): Promise<void>;
}

/** Images are listed in `attachments`, so their files go before the documents that name them. */
const COLLECTIONS = ['attachments', 'transactions', ...Object.values(SYNCED).map((s) => s.collection).filter((c) => c !== 'attachments'), 'ops'];

/**
 * Deletes everything the user has on the server. The mark comes first and goes last, so an interrupted
 * deletion is noticed at the next sync, and running this again finishes it.
 */
export async function eraseRecords(eraser: Eraser): Promise<void> {
  await eraser.create(DELETION);
  for (const collection of COLLECTIONS) {
    for (let ids = await eraser.some(collection); ids.length > 0; ids = await eraser.some(collection)) {
      if (collection === 'attachments') for (const id of ids) await eraser.removeImage(id);
      await eraser.removeAll(ids.map((id) => `${collection}/${id}`));
    }
  }
  await eraser.removeAll([HEAD]);
  await eraser.removeAll([DELETION]);
}
