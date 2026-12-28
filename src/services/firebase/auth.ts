import {
  type Auth,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';

export type SessionUser = { id: string; email: string; name: string; emailVerified: boolean };

export type AuthErrorCode =
  | 'credentials'
  | 'email_used'
  | 'invalid_email'
  | 'weak_password'
  | 'network'
  | 'too_many'
  | 'disabled'
  | 'sign_in_again'
  | 'unknown';

const CODES: Record<string, AuthErrorCode> = {
  'auth/invalid-credential': 'credentials',
  'auth/invalid-login-credentials': 'credentials',
  'auth/wrong-password': 'credentials',
  'auth/user-not-found': 'credentials',
  'auth/email-already-in-use': 'email_used',
  'auth/invalid-email': 'invalid_email',
  'auth/weak-password': 'weak_password',
  'auth/password-does-not-meet-requirements': 'weak_password',
  'auth/network-request-failed': 'network',
  'auth/too-many-requests': 'too_many',
  'auth/user-disabled': 'disabled',
  'auth/requires-recent-login': 'sign_in_again',
  'auth/user-token-expired': 'sign_in_again',
};

export class AuthFailure extends Error {
  constructor(readonly code: AuthErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = 'AuthFailure';
  }
}

export function toAuthFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) return error;
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  return new AuthFailure(CODES[code] ?? 'unknown', { cause: error });
}

export function createAuthService(auth: Auth) {
  // The session starts before the profile name is saved, so the name is remembered here until then.
  let pendingName = '';
  const toUser = (user: User): SessionUser => ({
    id: user.uid,
    email: user.email ?? '',
    name: user.displayName || pendingName,
    emailVerified: user.emailVerified,
  });
  const current = () => {
    if (!auth.currentUser) throw new AuthFailure('sign_in_again');
    return auth.currentUser;
  };
  const guard = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      throw toAuthFailure(error);
    }
  };

  return {
    observe: (listener: (user: SessionUser | null) => void) => onAuthStateChanged(auth, (u) => listener(u && toUser(u))),

    register: (name: string, email: string, password: string) =>
      guard(async () => {
        pendingName = name.trim();
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(user, { displayName: pendingName });
        // The account exists either way, and the banner offers to send the email again.
        await sendEmailVerification(user).catch(() => {});
      }),

    login: (email: string, password: string) =>
      guard(async () => {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }),

    logout: () => guard(() => signOut(auth)),

    /** Succeeds for unknown addresses too, so nobody can find out who has an account. */
    sendPasswordReset: (email: string) =>
      guard(() => sendPasswordResetEmail(auth, email.trim())).catch((error: AuthFailure) => {
        if (error.code !== 'credentials') throw error;
      }),

    sendVerification: () => guard(() => sendEmailVerification(current())),

    /** Asks the server whether the email has been verified meanwhile. */
    refresh: () =>
      guard(async () => {
        await reload(current());
        return toUser(current());
      }),

    /** Firebase deletes an account only shortly after its password was entered. */
    confirmPassword: (password: string) =>
      guard(async () => {
        const user = current();
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password));
      }),

    /** The records on the server must be gone before, because nobody can reach them afterwards. */
    deleteAccount: () => guard(() => deleteUser(current())),

    changePassword: (oldPassword: string, newPassword: string) =>
      guard(async () => {
        const user = current();
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, oldPassword));
        await updatePassword(user, newPassword);
      }),
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
