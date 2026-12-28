# Release Guide

From today's state to the store. **Owner** marks steps that need your accounts, money or decision. Do them in this order: each one can uncover problems that are cheaper to fix before the next.

## 1. Prove the rules (JDK)

```powershell
winget install --id EclipseAdoptium.Temurin.21.JRE -e
```
```powershell
npm run test:rules
```

Fix what fails before any deploy.

## 2. Try it on a phone (Owner: Expo account)

```powershell
npx eas-cli@latest login
```
```powershell
npx eas-cli@latest build --profile development --platform android
```

Install the build from the link it prints, run `npx expo start`, and go through section 4 of [TEST_REPORT.md](TEST_REPORT.md).

## 3. Connect Firebase (Owner)

Follow [FIREBASE_SETUP.md](FIREBASE_SETUP.md) for a `dev` project, deploy the rules there, and try two devices with airplane mode. Repeat for `prod` when `dev` works. Put the `prod` values into EAS, not into a file:

```powershell
npx eas-cli@latest env:create --environment production
```

## 4. Decide and publish (Owner)

| What | Where |
|---|---|
| Final app ID (Q-05). **Permanent after the first upload.** | `ios.bundleIdentifier` and `android.package` in `app.json` |
| Privacy policy and deletion page: fill in the placeholders, have them reviewed, publish both | `store/*.html`, any web space with HTTPS |
| Address of the policy | `extra.privacyUrl` in `app.json`. Settings then shows a link. |
| iOS or Android only (Q-07) | – |

A production build refuses to start until the ID and the policy address are set.

## 5. Build and upload (Owner: Play Console account, one-time fee)

```powershell
npx eas-cli@latest build --profile production --platform android
```

1. Let EAS create the signing key, and keep a backup: `npx eas-cli@latest credentials`.
2. Create the app in the Play Console with the texts and answers from `store/listing.md`, and add phone screenshots with invented data.
3. Upload to **internal testing** first. New personal developer accounts must also run a closed test with a number of testers for some time before production; check the current rule in the console.
4. Install from the store and run every journey against `prod`.
5. Start production with a staged rollout, for example 10%.

## 6. Versions

- `version` in `app.json` is what users see: 1.0.0, 1.0.1 for fixes, 1.1.0 for features. EAS counts the build number.
- Every release gets a Git tag and a dated section in the changelog.
- There are no over-the-air updates in version 1 (D-26).

## 7. When something goes wrong

| Problem | Do |
|---|---|
| A bad version is rolling out | Halt the rollout in the console, fix, build again. A store never goes back to an older version, so the fix needs a higher build number. |
| The database changed in the bad version | **An older app refuses a newer database.** Never tell users to install the old version. Fix forward with a new migration. |
| Wrong rules were deployed | Deploy the last tagged `firebase/firestore.rules`. Phones keep working offline and retry. |
| Records look wrong for one user | Settings, Data and privacy, "Check my records". Ask for the result before anything else, and never edit their documents by hand. |
| The online format must change | Raise `SCHEMA_VERSION`. Older apps then stop syncing and say "Update the app", but keep working. |

## 8. Before pressing release

- [ ] Section 4 of TEST_REPORT.md is empty or accepted by the owner
- [ ] Checklist in SECURITY.md section 10
- [ ] `npm audit` looked at again
- [ ] Store answers compared with the app
- [ ] Budget alert set on the `prod` project
