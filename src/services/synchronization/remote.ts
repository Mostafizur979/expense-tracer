import type { Fields } from '@/database/operation';

export interface RemoteTransaction {
  /** All reads must come before the first write. */
  get(path: string): Promise<Fields | null>;
  set(path: string, data: Fields): void;
}

/** One user's documents on the server. Paths are relative to users/{uid}. */
export interface Remote {
  /** Commits everything or nothing, and fails when offline instead of queueing. */
  transact<T>(work: (tx: RemoteTransaction) => Promise<T>): Promise<T>;
  read(path: string): Promise<Fields | null>;
  changesAfter(collection: string, seq: number, limit: number): Promise<Fields[]>;
  /** Calls back when another device has changed something. Returns a function that stops it. */
  watchHead(onChange: () => void): () => void;
}

export const HEAD = 'meta/sync';
/** Exists while the account is being deleted, and lets the security rules allow it. */
export const DELETION = 'meta/deletion';
export const SCHEMA_VERSION = 1;

/**
 * retry: offline or a passing problem. denied: the server refuses this operation, so trying again is
 * useless. sign_in: the session has ended. quota: today's free allowance is used up.
 */
export type RemoteErrorKind = 'retry' | 'denied' | 'sign_in' | 'quota';

export class RemoteError extends Error {
  constructor(readonly kind: RemoteErrorKind, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'RemoteError';
  }
}

/** The user asked for the account to be deleted, and that has not finished yet. */
export class DeletionInProgress extends Error {
  constructor() {
    super('The account is being deleted');
    this.name = 'DeletionInProgress';
  }
}

/** The data was written by a newer version of the app. */
export class UpdateRequired extends Error {
  constructor() {
    super('A newer version of the app is needed');
    this.name = 'UpdateRequired';
  }
}
