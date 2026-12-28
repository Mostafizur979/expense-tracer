import { deleteApp, type FirebaseApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';

import { type AuthService, createAuthService, type SessionUser } from '@/services/firebase/auth';

/** The real Firebase SDK against the local emulator. Run with npm run test:auth. */
const PROJECT = 'demo-expense';
const HOST = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'}`;
const PASSWORD = 'test-password-1';

let app: FirebaseApp;
let auth: AuthService;
let user: SessionUser | null | undefined;
let stop: () => void;

const settled = async (done: () => boolean) => {
  for (let i = 0; i < 100 && !done(); i++) await new Promise((r) => setTimeout(r, 20));
  expect(done()).toBe(true);
};
const codes = async () => {
  const response = await fetch(`${HOST}/emulator/v1/projects/${PROJECT}/oobCodes`);
  return ((await response.json()) as { oobCodes: { requestType: string; email: string; oobLink: string; oobCode: string }[] }).oobCodes;
};
const newEmail = () => `user-${Math.random().toString(36).slice(2)}@example.com`;

beforeEach(async () => {
  app = initializeApp({ apiKey: 'demo', projectId: PROJECT, authDomain: 'demo', appId: 'demo' }, String(Math.random()));
  const native = getAuth(app);
  connectAuthEmulator(native, HOST, { disableWarnings: true });
  auth = createAuthService(native);
  user = undefined;
  stop = auth.observe((u) => (user = u));
  await settled(() => user !== undefined);
});
afterEach(async () => {
  stop();
  await deleteApp(app);
});

test('register signs in with the name, sends a verification email, and logout ends the session', async () => {
  const email = newEmail();
  await auth.register('  Karim Uddin ', ` ${email} `, PASSWORD);
  await settled(() => !!user);
  expect(user).toMatchObject({ email, name: 'Karim Uddin', emailVerified: false });

  const mail = (await codes()).find((c) => c.email === email && c.requestType === 'VERIFY_EMAIL')!;
  await fetch(mail.oobLink);
  expect((await auth.refresh()).emailVerified).toBe(true);

  await auth.logout();
  await settled(() => user === null);
  await auth.login(email, PASSWORD);
  await settled(() => !!user);
});

test('wrong password and unknown email give the same answer', async () => {
  const email = newEmail();
  await auth.register('A', email, PASSWORD);
  await expect(auth.login(email, 'wrong-password')).rejects.toMatchObject({ code: 'credentials' });
  await expect(auth.login(newEmail(), PASSWORD)).rejects.toMatchObject({ code: 'credentials' });
  await expect(auth.register('B', email, PASSWORD)).rejects.toMatchObject({ code: 'email_used' });
});

test('password reset works and never reveals who has an account', async () => {
  const email = newEmail();
  await auth.register('A', email, PASSWORD);
  await auth.sendPasswordReset(email);
  await auth.sendPasswordReset(newEmail());
  expect((await codes()).filter((c) => c.requestType === 'PASSWORD_RESET' && c.email === email)).toHaveLength(1);
});

test('changing the password needs the old one', async () => {
  const email = newEmail();
  await auth.register('A', email, PASSWORD);
  await expect(auth.changePassword('wrong-password', 'new-password-2')).rejects.toMatchObject({ code: 'credentials' });
  await auth.changePassword(PASSWORD, 'new-password-2');
  await auth.logout();
  await expect(auth.login(email, PASSWORD)).rejects.toMatchObject({ code: 'credentials' });
  await auth.login(email, 'new-password-2');
});

test('deleting the account needs the password, and afterwards nobody can log in with it', async () => {
  const email = newEmail();
  await auth.register('A', email, PASSWORD);
  await expect(auth.confirmPassword('wrong-password')).rejects.toMatchObject({ code: 'credentials' });
  await auth.confirmPassword(PASSWORD);
  await auth.deleteAccount();
  await settled(() => user === null);
  await expect(auth.login(email, PASSWORD)).rejects.toMatchObject({ code: 'credentials' });
});
