import { z } from 'zod';

const schema = z.object({
  apiKey: z.string().min(1),
  authDomain: z.string().min(1),
  projectId: z.string().min(1),
  storageBucket: z.string().optional(),
  messagingSenderId: z.string().optional(),
  appId: z.string().min(1),
});

export type FirebaseConfig = z.infer<typeof schema>;

/** Expo replaces these names at build time, so each must be written out in full. */
const fromEnvironment = () => ({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
});

/** Null when no project is set up yet, which is allowed only during development. */
export function readFirebaseConfig(values: Record<string, string | undefined> = fromEnvironment()): FirebaseConfig | null {
  if (Object.values(values).every((value) => !value)) return null;
  const result = schema.safeParse(values);
  if (result.success) return result.data;
  const names = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Firebase configuration is incomplete: ${names}. See .env.example.`);
}
