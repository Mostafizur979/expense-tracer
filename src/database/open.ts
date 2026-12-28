import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import { createDatabase, type Database, type SqlConnection } from './database';
import { migrate, type Migration } from './migrate';

export class DatabaseUnreadableError extends Error {
  constructor(options?: ErrorOptions) {
    super('The local database cannot be opened with the stored key', options);
    this.name = 'DatabaseUnreadableError';
  }
}

const KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  // Readable in the background after the first unlock, and never copied to another device.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function encryptionKey(name: string): Promise<string> {
  const id = `dbkey.${name}`;
  const stored = await SecureStore.getItemAsync(id, KEY_OPTIONS);
  if (stored) return stored;
  const bytes = await Crypto.getRandomBytesAsync(32);
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(id, key, KEY_OPTIONS);
  return key;
}

async function connect(name: string): Promise<SqlConnection> {
  const db = await SQLite.openDatabaseAsync(name, { useNewConnection: true });
  try {
    // Without SQLCipher, PRAGMA key is ignored silently and data would be stored in the clear.
    const cipher = await db.getFirstAsync('PRAGMA cipher_version');
    if (cipher) {
      const key = await encryptionKey(name);
      if (!/^[0-9a-f]{64}$/.test(key)) throw new Error('Stored database key is malformed');
      await db.execAsync(`PRAGMA key = "x'${key}'"`);
      await db.getFirstAsync('SELECT count(*) FROM sqlite_master').catch((cause) => {
        throw new DatabaseUnreadableError({ cause });
      });
    } else if (!__DEV__) {
      throw new Error('This build has no database encryption');
    }
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => void (await db.runAsync(sql, [...params])),
    all: <T>(sql: string, params: readonly (string | number | null)[] = []) => db.getAllAsync<T>(sql, [...params]),
    close: () => db.closeAsync(),
  };
}

export async function openDatabase(name: string, migrations: readonly Migration[]): Promise<Database> {
  const writer = await connect(name);
  try {
    await migrate(writer, migrations);
    // The browser preview cannot open the same file twice.
    return createDatabase(writer, Platform.OS === 'web' ? writer : await connect(name));
  } catch (error) {
    await writer.close().catch(() => {});
    throw error;
  }
}
