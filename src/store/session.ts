import { create } from 'zustand';

import type { Database } from '@/database/database';
import type { CurrencyCode } from '@/domain/money';
import type { SessionUser } from '@/services/firebase/auth';

type State = {
  status: 'loading' | 'signedOut' | 'signedIn' | 'failed';
  /** Whose records could not be read, which a rebuild from the online copy can solve. */
  unreadable: SessionUser | null;
  user: SessionUser | null;
  /** Kept after signing out, so screens that are still closing do not lose it in the middle of a render. */
  db: Database | null;
  /** The user's one currency, for every amount on screen. */
  currency: CurrencyCode;
};

export const useSession = create<State>()(() => ({ status: 'loading', unreadable: null, user: null, db: null, currency: 'BDT' }));

/** The signed-in user's database. Only for screens behind the sign-in guard. */
export function useDb(): Database {
  const db = useSession((s) => s.db);
  if (!db) throw new Error('No database is open');
  return db;
}
