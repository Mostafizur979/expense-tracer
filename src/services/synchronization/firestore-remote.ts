import {
  collection, doc, type Firestore, FirestoreError, getDocFromServer, getDocsFromServer, limit, onSnapshot, orderBy, query, runTransaction, where,
} from 'firebase/firestore';

import type { Fields } from '@/database/operation';

import { HEAD, type Remote, RemoteError, type RemoteErrorKind } from './remote';

const KINDS: Partial<Record<FirestoreError['code'], RemoteErrorKind>> = {
  'permission-denied': 'denied',
  'invalid-argument': 'denied',
  unauthenticated: 'sign_in',
  'resource-exhausted': 'quota',
};

const TIMEOUT_MS = 30_000;

/** A request that hangs counts as failed. If it arrives after all, the receipt makes the repeat harmless. */
export async function request<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RemoteError('retry', 'timeout')), TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, timeout]);
  } catch (error) {
    if (error instanceof FirestoreError) throw new RemoteError(KINDS[error.code] ?? 'retry', error.code, { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function createFirestoreRemote(firestore: Firestore, userId: string): Remote {
  const at = (path: string) => doc(firestore, `users/${userId}/${path}`);
  return {
    transact: (work) =>
      request(
        runTransaction(firestore, (tx) =>
          work({
            get: async (path) => ((await tx.get(at(path))).data() as Fields | undefined) ?? null,
            set: (path, data) => void tx.set(at(path), data),
          })
        )
      ),
    read: async (path) => ((await request(getDocFromServer(at(path)))).data() as Fields | undefined) ?? null,
    async changesAfter(name, seq, count) {
      const changes = query(collection(firestore, `users/${userId}/${name}`), where('seq', '>', seq), orderBy('seq'), limit(count));
      return (await request(getDocsFromServer(changes))).docs.map((d) => d.data() as Fields);
    },
    // Losing the listener is harmless: the other triggers still start a sync.
    watchHead: (onChange) => onSnapshot(at(HEAD), onChange, () => {}),
  };
}
