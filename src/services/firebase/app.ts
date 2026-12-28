import { type FirebaseApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { connectFirestoreEmulator, type Firestore, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import { type FirebaseStorage, getStorage } from 'firebase/storage';
import { Platform } from 'react-native';

import { deviceStore } from '@/database/device-store';

import { type AuthService, createAuthService } from './auth';
import { readFirebaseConfig } from './config';

/** `storage` is null until Cloud Storage is enabled for the project. Images then wait on the device. */
export type FirebaseServices = { app: FirebaseApp; auth: AuthService; firestore: Firestore; storage: FirebaseStorage | null };

let services: FirebaseServices | null | undefined;

/** Null when Firebase is not configured. */
export function firebase(): FirebaseServices | null {
  if (services !== undefined) return services;
  const config = readFirebaseConfig();
  if (!config) return (services = null);

  const app = initializeApp(config);
  const auth =
    Platform.OS === 'web' ? getAuth(app) : initializeAuth(app, { persistence: getReactNativePersistence(deviceStore) });
  const emulator = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR;
  if (__DEV__ && emulator) connectAuthEmulator(auth, emulator, { disableWarnings: true });

  // SQLite and the outbox handle offline use. A second, hidden queue here would break exactly-once sync.
  const firestore = initializeFirestore(app, { localCache: memoryLocalCache() });
  const firestoreEmulator = process.env.EXPO_PUBLIC_FIREBASE_FIRESTORE_EMULATOR;
  if (__DEV__ && firestoreEmulator) {
    const [host, port] = firestoreEmulator.split(':');
    connectFirestoreEmulator(firestore, host, Number(port));
  }

  services = {
    app,
    auth: createAuthService(auth),
    firestore,
    storage: config.storageBucket ? getStorage(app) : null,
  };
  return services;
}
