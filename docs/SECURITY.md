# Security

## 1. What we protect against

| Threat | Protection |
|---|---|
| Another user reads or changes data | Firestore and Storage rules check `request.auth.uid` on every path |
| Phone storage is copied or extracted | SQLCipher database; key in Keychain / Keystore |
| Lost, unlocked phone | Hidden balance option; app lock is proposed for after v1 (Q-13) |
| Secrets in the repository or app | Only public Firebase client config ships in the app; no service accounts anywhere |
| A modified client writes bad data | Rules enforce shape, immutability and balance; the client validates everything it pulls |
| Account takeover | Firebase password policy, email verification, re-authentication for sensitive actions |
| Data leaks through logs or notifications | No financial values in logs; lock-screen text is configurable |

Not covered: a rooted or compromised phone with the app open, and the Firebase project owner, who can read stored data. Data is encrypted in transit and at rest by Google, but it is not end-to-end encrypted. The privacy policy must say so.

## 2. Local data

- One database per user: `u_<hash of uid>.db`. Its random 256-bit key is stored in `expo-secure-store` as available only on this device after first unlock, so background sync can run.
- Every open checks `PRAGMA cipher_version`. A release build stops if encryption is unavailable, because SQLite would otherwise ignore the key silently.
- Receipt images are stored as normal files in the app's private directory. They are protected by the operating system, not by SQLCipher.
- The database and images are excluded from Android Auto Backup and iCloud backup. A restored copy would be unreadable without its key.
- CSV and JSON exports are plain text. The app warns before sharing. Its temporary copy is deleted at the next export or start, because the receiving app may still be reading it.

## 3. Sessions

- Tokens are kept in an encrypted device-level database through the Firebase persistence adapter, never in plain AsyncStorage.
- Changing the password or email and deleting the account require recent sign-in.
- Email enumeration protection stays on. Login and reset messages never reveal whether an email is registered.
- The last user's ID, name and email are kept in the encrypted device database, so their records open without internet. Firebase confirms the session afterwards and ends it if the account was signed out or removed.
- Logout cancels scheduled reminders, closes the database and clears in-memory state.

## 4. Firestore rules

The rules are in `firebase/firestore.rules` and their tests in `firebase/tests/firestore.emulator.test.ts`. **The tests have not been run yet**, because the emulator needs a JDK. Do not deploy before `npm run test:rules` passes.

What they enforce: only the owner reads or writes; transactions balance, never change except for note and reference, and are deleted only during account deletion; a reversal has the ID `rev_<original>`; each commit moves the sequence by exactly one; revisions increase by one; the class of an account and the direction of a loan are fixed.

They also check types, sizes and allowed values per collection. Limits that shape the rules: 10 document lookups for a single-document request and 20 for a transaction or batch, with repeated lookups possibly cached; no loops, which is why transactions are capped at 10 lines.

## 5. Storage rules

In `firebase/storage.rules`, not yet tested: only the owner has access, files are created once and never overwritten, at most 5 MB, JPEG, PNG or WebP.

## 6. Secrets and configuration

- Firebase client values are read from `EXPO_PUBLIC_*` variables in `.env.local`, which Git ignores. They end up inside the app and are not secret; the rules are the protection.
- `.env.example` lists the names without values.
- Service account keys, signing keys and store credentials never enter the repository. EAS holds signing credentials.
- App Check is not in v1: the Firebase JS SDK has no built-in attestation provider for React Native. Compensating controls are strict rules, API key restrictions and budget alerts.

## 7. Input validation

Forms, route parameters and every Firestore document pass through Zod. SQL always uses bound parameters. CSV cells beginning with `=`, `+`, `-`, `@`, tab or carriage return are prefixed with an apostrophe when they come from user text, to stop formula injection. Numeric columns are left as numbers.

## 8. Account deletion

1. Type the account email and the password, which signs in again.
2. Create `meta/deletion`, which unlocks deletion in the rules.
3. Delete stored images, then all documents in batches, then `meta/deletion`, then the Auth user.
4. Remove the local database, key, images and reminders.

If interrupted, the next sync notices `meta/deletion` and offers "Finish deleting my account", which repeats all steps. Tested with an interruption after every single request (`deletion.test.ts`). Google Play also requires a web page: a draft is in `store/delete-account.html`.

## 9. Review of 2026-12-28 (S11-03)

| Checked | Result |
|---|---|
| Secrets in Git history, working tree and Android bundle | None found |
| Text written to the log | Error objects only; no amounts, names or tokens. Firebase errors can contain a document path with the user ID. |
| Android permissions | Internet, vibrate, storage up to Android 12, notifications. Microphone removed. Drawing over other apps is blocked outside development. |
| Backups | `allowBackup` is off. Android 12+ may still copy app files in a phone-to-phone transfer. The database then has no key, and the app offers a rebuild. |
| Exports | Formulas in user text are made harmless; tested |
| Lock screen | No name or amount by default; tested |
| Dependencies (`npm audit`) | 2 high and 22 moderate, all in tools or in the CSS parser of `react-native-svg`, which the app never gives outside input. The offered fix would downgrade that library to version 10. Check again before release. |
| Firestore and Storage rules | **Open.** Extended for budgets, settings and deletion, but never run: needs a JDK |
| Encryption on a real phone | **Open** |

## 10. Release checklist

- [ ] Emulator rule tests pass, including access by another user and by nobody
- [ ] Release build confirms `cipher_version`, and a copied database file cannot be opened
- [ ] No secrets in the Git history or the app bundle
- [ ] Logs from a full session contain no financial or personal data
- [ ] Backups exclude the database
- [ ] Privacy policy and store data-safety forms match actual behavior
