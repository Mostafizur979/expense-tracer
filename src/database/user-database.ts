import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type { Database } from './database';
import { USER_MIGRATIONS } from './migrations';
import { openDatabase } from './open';
import { seedUser } from './seed';

/** Names this user's files on the device without revealing the account. */
export async function userKey(userId: string): Promise<string> {
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, userId);
  return `u_${hash.slice(0, 32)}`;
}

/** Each user has a separate encrypted file, so no query can reach another user's records. */
export async function openUserDatabase(userId: string, fullName: string): Promise<Database> {
  const db = await openDatabase(`${await userKey(userId)}.db`, USER_MIGRATIONS);
  try {
    await seedUser(db, fullName);
    return db;
  } catch (error) {
    await db.close().catch(() => {});
    throw error;
  }
}

/** Deletes the records and their key from this device. The database must be closed. */
export async function deleteUserDatabase(userId: string): Promise<void> {
  const name = `${await userKey(userId)}.db`;
  await SQLite.deleteDatabaseAsync(name);
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(`dbkey.${name}`);
}
