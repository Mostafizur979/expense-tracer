import { z } from 'zod';

import type { Database } from '@/database/database';
import { deviceStore } from '@/database/device-store';
import { DatabaseUnreadableError } from '@/database/open';
import { baseCurrency } from '@/database/repositories/settings';
import { deleteUserDatabase, openUserDatabase, userKey } from '@/database/user-database';
import { firebase } from '@/services/firebase/app';
import type { SessionUser } from '@/services/firebase/auth';
import { cleanUpImages, deleteImagesOf, setImageOwner } from '@/services/storage/images';
import { clearExports } from '@/services/export/share';
import { startReminders, stopReminders } from '@/services/notifications';
import { startSync, stopSync } from '@/services/synchronization';
import { eraseRecords } from '@/services/synchronization/deletion';
import { createFirestoreEraser } from '@/services/synchronization/firestore-eraser';
import { useSession } from '@/store/session';

const KEY = 'session';
const cachedUser = z.object({ id: z.string().min(1), email: z.string(), name: z.string(), emailVerified: z.boolean() });

let queue: Promise<void> = Promise.resolve();
let stopObserving: (() => void) | undefined;

/** Opening and closing databases must never overlap. */
const inOrder = (work: () => Promise<void>) => (queue = queue.then(work, work));

async function enter(user: SessionUser): Promise<void> {
  const state = useSession.getState();
  if (state.status === 'signedIn' && state.user?.id === user.id) {
    useSession.setState({ user });
  } else {
    const previous = state.db;
    await stopSync();
    await stopReminders();
    const db = await openUserDatabase(user.id, user.name).catch((error: unknown) => {
      if (error instanceof DatabaseUnreadableError) useSession.setState({ unreadable: user });
      throw error;
    });
    setImageOwner(await userKey(user.id));
    const readCurrency = async () => useSession.setState({ currency: await baseCurrency(db) });
    await readCurrency();
    db.subscribe(['settings'], () => void readCurrency().catch(() => {}));
    useSession.setState({ status: 'signedIn', unreadable: null, user, db });
    startReminders(db);
    await startSync(db, user.id);
    cleanUpImages(db).catch((error: unknown) => console.warn('Images were not cleaned up', error));
    await previous?.close().catch(() => {});
  }
  await deviceStore.setItem(KEY, JSON.stringify(user));
}

/** Set when the user chose to remove the records while logging out. */
let removeOnLeave = false;

async function leave(): Promise<void> {
  const { db, user }: { db: Database | null; user: SessionUser | null } = useSession.getState();
  useSession.setState({ status: 'signedOut', user: null });
  await deviceStore.removeItem(KEY);
  await stopSync();
  await stopReminders();
  await db?.close().catch(() => {});
  if (removeOnLeave && user) {
    deleteImagesOf(await userKey(user.id));
    await deleteUserDatabase(user.id);
  }
  removeOnLeave = false;
}

const fail = (error: unknown) => {
  console.error('Session failed', error);
  useSession.setState({ status: 'failed' });
};

async function readCached(): Promise<SessionUser | null> {
  const text = await deviceStore.getItem(KEY);
  try {
    return text ? cachedUser.parse(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

/**
 * Opens the last user's records at once, so the app starts without internet. Firebase confirms the
 * session afterwards and ends it if the account was signed out or removed.
 */
export async function startSession(): Promise<void> {
  stopObserving?.();
  clearExports();
  try {
    const cached = await readCached();
    if (cached) await inOrder(() => enter(cached));
    const services = firebase();
    if (services) stopObserving = services.auth.observe((user) => void inOrder(() => (user ? enter(user) : leave())).catch(fail));
    else if (!cached) useSession.setState({ status: 'signedOut' });
  } catch (error) {
    fail(error);
  }
}

/** By default the encrypted records stay on the device for the next login. */
export async function logout({ removeData = false } = {}): Promise<void> {
  const services = firebase();
  removeOnLeave = removeData;
  // With Firebase, the observer reports the change and closes the database.
  if (services) await services.auth.logout();
  else await inOrder(leave);
}

/**
 * Deletes the online records, the account, and then what is on this phone. When it fails halfway, the next
 * sync notices, and doing it again finishes the rest.
 */
export async function deleteAccount(password: string): Promise<void> {
  const services = firebase();
  const { user, db } = useSession.getState();
  if (!services || !user || !db) return;
  await services.auth.confirmPassword(password);
  await stopSync();
  try {
    await eraseRecords(createFirestoreEraser(services.firestore, services.storage, user.id));
    removeOnLeave = true;
    await services.auth.deleteAccount();
  } catch (error) {
    removeOnLeave = false;
    await startSync(db, user.id);
    throw error;
  }
}

/** Replaces records that cannot be read with the online copy. Changes that were never synced are lost. */
export async function rebuild(): Promise<void> {
  const user = useSession.getState().unreadable;
  if (!user || !firebase()) return;
  await inOrder(async () => {
    await deleteUserDatabase(user.id);
    await enter(user);
  }).catch(fail);
}

/** Development without a Firebase project. */
export const enterWithoutAccount = () =>
  inOrder(() => enter({ id: 'development', email: 'developer@example.com', name: 'Developer', emailVerified: true })).catch(fail);

export const isFirebaseConfigured = () => firebase() !== null;

export async function refreshUser(): Promise<SessionUser> {
  const user = await firebase()!.auth.refresh();
  await inOrder(() => enter(user));
  return user;
}

export const updateCachedName = (name: string) =>
  inOrder(async () => {
    const { user } = useSession.getState();
    if (user) await enter({ ...user, name });
  });
