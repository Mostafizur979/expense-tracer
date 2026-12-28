import { randomBytes, randomUUID as uuid } from 'node:crypto';

/** Stands in for expo-crypto when repositories run in Node. */
export const randomUUID = () => uuid();
export const getRandomBytes = (count: number) => new Uint8Array(randomBytes(count));
