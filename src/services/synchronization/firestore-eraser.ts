import { collection, doc, type Firestore, getDocsFromServer, limit, query, setDoc, writeBatch } from 'firebase/firestore';
import { deleteObject, type FirebaseStorage, ref, StorageError } from 'firebase/storage';

import type { Eraser } from './deletion';
import { request } from './firestore-remote';

/** Firestore accepts at most 500 writes at once. */
const BATCH = 400;

export function createFirestoreEraser(firestore: Firestore, storage: FirebaseStorage | null, userId: string): Eraser {
  const root = `users/${userId}`;
  return {
    create: (path) => request(setDoc(doc(firestore, `${root}/${path}`), { requestedAt: Date.now() })),
    some: async (name) => (await request(getDocsFromServer(query(collection(firestore, `${root}/${name}`), limit(BATCH))))).docs.map((d) => d.id),
    removeAll: (paths) => {
      const batch = writeBatch(firestore);
      for (const path of paths) batch.delete(doc(firestore, `${root}/${path}`));
      return request(batch.commit());
    },
    async removeImage(id) {
      if (!storage) return;
      await deleteObject(ref(storage, `${root}/attachments/${id}`)).catch((error: unknown) => {
        // Never uploaded, or already deleted before an interruption.
        if (!(error instanceof StorageError) || error.code !== 'storage/object-not-found') throw error;
      });
    },
  };
}
