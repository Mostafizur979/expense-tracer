# Firebase Setup

**Status: one project exists** with sign-in and Firestore (region `africa-south1`), and its database rules are online since 2026-12-29. Cloud Storage and a separate `prod` project are not set up. Steps marked **Owner** need the project owner's Google sign-in. Nobody should send a password, token or service account key to an assistant or put one in this repository.

The owner has named the Google account to use. It is intentionally not written here; ask the owner.

## 1. Decide first

| Decision | Note |
|---|---|
| Region (Q-06) | Permanent for the project |
| App identifiers (Q-05) | Used for API key restrictions |
| Second owner (Q-10) | Strongly recommended, because the main account belongs to a university |
| Blaze plan (Q-01) | Needed only for Cloud Storage. Everything else in v1 runs on the free Spark plan. |

## 2. Create the projects (Owner, Sprint 1)

Repeat for `dev` and `prod`. `prod` can wait until Sprint 12.

1. Open the [Firebase console](https://console.firebase.google.com/) with the chosen account and create a project. Google Analytics is not needed.
2. In **Project settings → Users and permissions**, add the second owner.
3. In **Authentication**, enable the **Email/Password** provider. Leave email-link sign-in off. Keep email enumeration protection on, and set a password policy of at least 8 characters.
4. In **Firestore**, create a Standard edition database named `(default)` in the chosen region, in **production mode**. It then denies all access until our rules are deployed.
5. In **Project settings → Your apps**, register a **Web app**. The JS SDK uses the web configuration on phones too. Hosting is not needed.
6. Copy the configuration values into `.env.local`:

```
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

`google-services.json` and `GoogleService-Info.plist` are not used, because there is no native Firebase SDK.

## 3. Cloud Storage (Owner, before Sprint 7)

1. Upgrade the project to Blaze and link a billing account.
2. Create a budget alert at a low amount, such as 1 USD. It sends a warning; it does not stop spending.
3. Create the default bucket. Free-tier eligibility depends on the bucket's region, so check the [pricing page](https://firebase.google.com/pricing) before choosing one.

Without Blaze, leave `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` empty. Receipts then work on the device, and their upload waits.

## 4. Command line and emulator (Sprint 1)

The emulator needs Java. The test commands use `firebase-tools` 15.40.0, which runs on Java 21. Version 16 needs Java 25, so upgrade both together. Then the owner signs in, which opens a browser:

```powershell
npx firebase-tools@latest login
```

Rules, indexes and emulator ports live in `firebase/` and `firebase.json`. Tests use a `demo-` project ID, which cannot reach a real project. The sign-in emulator runs without a JDK, and the app can use it through `EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR` in `.env.local`. `EXPO_PUBLIC_FIREBASE_FIRESTORE_EMULATOR` does the same for the database.

```powershell
npm run test:auth
npm run test:rules
```

## 5. Deploying rules

Only after the rule tests pass, first to `dev`, then to `prod`, each time with the owner's approval. Add `storage` to `--only` once Cloud Storage exists. There are no composite indexes.

```powershell
npx firebase-tools@latest deploy --only firestore:rules --project YOUR_PROJECT_ID
```

## 6. Usage rules

- All Firebase imports stay inside `src/services/firebase` and `src/services/synchronization`.
- Initialize Firestore with the memory cache. Offline persistence stays off.
- Initialize Auth once with the custom persistence adapter. Past SDK versions had type and export problems around `getReactNativePersistence`, so Sprint 1 verifies the installed version and pins it.
- Password reset and verification emails use Firebase's templates and hosted pages.
- Cloud Functions are not used in v1.

## 7. Verification

- [ ] A test user can register in the emulator and in `dev`
- [ ] A signed-out request to Firestore is denied
- [ ] User A cannot read user B's path
- [ ] `git grep` finds no real configuration values
