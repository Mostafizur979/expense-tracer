import type { Persistence } from 'firebase/auth';

// firebase 13 exports this function at runtime on React Native but leaves it out of its public types.
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
