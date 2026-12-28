import { create } from 'zustand';

/**
 * off: no online account in this build. waiting: will try again by itself. sign_in: the session has
 * ended. quota: the free daily allowance is used up. update: the data needs a newer app.
 * deleting: the account is being deleted, which has to be finished.
 */
export type SyncPhase = 'off' | 'idle' | 'syncing' | 'waiting' | 'sign_in' | 'quota' | 'update' | 'deleting';

type State = {
  phase: SyncPhase;
  /** Records received so far while a new device is filled for the first time. */
  restoring: number | null;
  /** Failed checks after the first download. */
  problems: string[];
};

export const useSync = create<State>()(() => ({ phase: 'off', restoring: null, problems: [] }));
