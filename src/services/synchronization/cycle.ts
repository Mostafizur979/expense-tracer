import type { Database } from '@/database/database';

import { pull } from './pull';
import { ensureHead, push, recoverInterrupted, SyncConflict } from './push';
import type { Remote } from './remote';

const MAX_ROUNDS = 10;

/** One complete exchange. Ends when everything here has been sent and everything there has been received. */
export async function syncCycle(db: Database, remote: Remote, onProgress?: (applied: number) => void, pageSize?: number): Promise<{ applied: number; sent: number }> {
  let applied = 0;
  let sent = 0;
  await ensureHead(db, remote);
  await recoverInterrupted(db, remote);
  for (let round = 1; ; round++) {
    applied += await pull(db, remote, onProgress, pageSize);
    try {
      sent += await push(db, remote);
      break;
    } catch (error) {
      // Another device was faster between the pull and the push. Pull again and merge.
      if (!(error instanceof SyncConflict) || round === MAX_ROUNDS) throw error;
    }
  }
  await db.write((tx) =>
    tx.run("INSERT INTO sync_kv (key, value) VALUES ('last_synced_at', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", [String(Date.now())])
  );
  return { applied, sent };
}
