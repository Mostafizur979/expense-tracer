import type { Database } from '@/database/database';
import type { SyncPhase } from '@/store/sync';

import { syncCycle } from './cycle';
import { DeletionInProgress, type Remote, RemoteError, UpdateRequired } from './remote';

const AFTER_CHANGE_MS = 2_000;
const LONGEST_WAIT_MS = 15 * 60_000;
const QUOTA_WAIT_MS = 60 * 60_000;

/** A random wait up to a limit that doubles each time, so many devices do not return at the same moment. */
export const backoff = (attempt: number, random: () => number = Math.random) =>
  Math.round(random() * Math.min(LONGEST_WAIT_MS, AFTER_CHANGE_MS * 2 ** attempt));

type Options = {
  db: Database;
  remote: Remote;
  onPhase: (phase: SyncPhase) => void;
  onProgress?: (applied: number) => void;
  /** Runs after each successful cycle, for example to transfer images. */
  afterCycle?: (applied: number) => Promise<void>;
  wait?: (attempt: number) => number;
  changeDelay?: number;
};

export type SyncEngine = ReturnType<typeof createSyncEngine>;

/** Runs one cycle at a time, repeats when something changed meanwhile, and waits longer after each failure. */
export function createSyncEngine({ db, remote, onPhase, onProgress, afterCycle, wait = backoff, changeDelay = AFTER_CHANGE_MS }: Options) {
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let again = false;
  let stopped = false;
  let attempt = 0;

  const schedule = (ms: number) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => void request(), ms);
  };
  const lastOperation = async () => (await db.first<{ n: number | null }>('SELECT max(seq) AS n FROM outbox'))?.n ?? 0;

  async function work(): Promise<void> {
    do {
      again = false;
      onPhase('syncing');
      try {
        const before = await lastOperation();
        const { applied } = await syncCycle(db, remote, onProgress);
        await afterCycle?.(applied);
        attempt = 0;
        if (stopped) return;
        onPhase('idle');
        // Something may have been recorded after the last look at the queue.
        if ((await lastOperation()) > before) again = true;
      } catch (error) {
        if (stopped) return;
        if (error instanceof UpdateRequired) return onPhase('update');
        if (error instanceof DeletionInProgress) return onPhase('deleting');
        const kind = error instanceof RemoteError ? error.kind : 'retry';
        if (!(error instanceof RemoteError)) console.error('Sync failed', error);
        if (kind === 'sign_in') return onPhase('sign_in');
        onPhase(kind === 'quota' ? 'quota' : 'waiting');
        return schedule(kind === 'quota' ? QUOTA_WAIT_MS : wait(++attempt));
      }
    } while (again && !stopped);
  }

  /** Starts a cycle, or makes the running one repeat. Resolves when it has finished. */
  function request(): Promise<void> {
    if (stopped) return Promise.resolve();
    clearTimeout(timer);
    if (running) {
      again = true;
      return running;
    }
    running = work().finally(() => {
      running = null;
    });
    return running;
  }

  const stops = [
    db.subscribe(['outbox'], () => {
      if (!running) schedule(changeDelay);
    }),
    remote.watchHead(() => {
      if (!running) schedule(0);
    }),
  ];

  return {
    request,
    /** Waits for a running cycle, so the database can be closed afterwards. */
    async stop() {
      stopped = true;
      clearTimeout(timer);
      stops.forEach((stop) => stop());
      await running?.catch(() => {});
    },
  };
}
