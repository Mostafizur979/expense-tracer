import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';

import type { Database } from '@/database/database';
import { findIntegrityProblems } from '@/database/integrity';
import { firebase } from '@/services/firebase/app';
import { createFirebaseFiles } from '@/services/storage/firebase-files';
import { downloadImage, type RemoteFiles, uploadImages } from '@/services/storage/transfer';
import { useSync } from '@/store/sync';

import { backoff, createSyncEngine, type SyncEngine } from './engine';
import { createFirestoreRemote } from './firestore-remote';

type Active = { engine: SyncEngine; db: Database; files: RemoteFiles | null; stopListening: () => void };
let active: Active | null = null;
const requested = new Set<string>();

/** Starts syncing the signed-in user's database. Does nothing without a Firebase project. */
export async function startSync(db: Database, userId: string): Promise<void> {
  await stopSync();
  const services = firebase();
  if (!services) return useSync.setState({ phase: 'off', restoring: null });

  const isNew = !(await db.first("SELECT 1 AS done FROM sync_kv WHERE key = 'last_synced_at'"));
  let first = isNew;
  useSync.setState({ phase: 'idle', restoring: isNew ? 0 : null, problems: [] });
  const files = services.storage ? createFirebaseFiles(services.storage, userId) : null;
  const engine = createSyncEngine({
    db,
    remote: createFirestoreRemote(services.firestore, userId),
    onPhase: (phase) => useSync.setState(phase === 'syncing' || phase === 'idle' ? { phase } : { phase, restoring: null }),
    onProgress: (applied) => first && useSync.setState({ restoring: applied }),
    afterCycle: async (applied) => {
      if (first) {
        first = false;
        useSync.setState({ restoring: null, problems: applied > 0 ? await findIntegrityProblems(db) : [] });
      }
      if (files) await uploadImages(db, files, backoff);
    },
  });

  const network = addNetworkStateListener(({ isConnected }) => {
    if (isConnected) void engine.request();
  });
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active') void engine.request();
  });
  active = {
    engine,
    db,
    files,
    stopListening: () => {
      network.remove();
      app.remove();
    },
  };
  void engine.request();
}

/** Waits for a running cycle, so the database can be closed afterwards. */
export async function stopSync(): Promise<void> {
  const current = active;
  active = null;
  requested.clear();
  current?.stopListening();
  await current?.engine.stop();
  useSync.setState({ phase: 'off', restoring: null });
}

export const syncNow = (): Promise<void> => active?.engine.request() ?? Promise.resolve();

/** Asks once per app start for an image that is not on this device yet. */
export function requestImage(id: string): void {
  if (!active?.files || requested.has(id)) return;
  requested.add(id);
  // The other device may not have uploaded it yet. The placeholder stays until the next attempt.
  downloadImage(active.db, active.files, id).catch(() => {});
}
