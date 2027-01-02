# Expense Tracker

@AGENTS.md

Personal expense tracker for Android and iOS (Expo SDK 58, React Native, TypeScript). Accounts, income, expenses, transfers, journal vouchers, personal loans, budgets and reports. Offline-first: SQLite on the device, synchronized through Firebase. Default currency BDT. bKash-inspired usability without its branding.

## Current status

- **Sprints 1 to 10 are code complete (2026-12-28).** Sprints 11 and 12 are done as far as possible without a phone, a JDK and the owner's accounts. `docs/RELEASE_GUIDE.md` has the remaining steps in order.
- **Not verified yet:** anything on a phone (development build, encryption, camera, receipt files, login persistence, background sync, reminders, animation smoothness), sync between two real devices, image transfer and the Storage rules, which have no test run yet. The Firestore rules passed their tests and went online on 2026-12-29, and a first real sync from the browser preview worked. Run `npm run test:rules` before every deployment of them.
- Test APKs come from the EAS profile `preview` with a remote signing key and a rising version code. Since 2027-01-02 they are built in the Expo account `mostafizur4130s-team`, which has its own signing key: an APK from there cannot update builds 1 to 4 of the account `mostafizur4130`, so those must be uninstalled after a sync. Build 5, started on 2027-01-02, is the first one there and has the new look (D-29 to D-31) with the native `expo-blur`. No phone results are recorded yet. `.easignore` must follow `.gitignore`, except that `.env` is uploaded.
- Without Firebase configuration the app runs locally, and sync shows "Only on this phone".
- The app ID `com.example.expensetracker` is a placeholder. `app.config.ts` refuses a production build until the owner chooses one and sets `extra.privacyUrl`.
- Update this section when a sprint starts or ends.

## Start of a session

1. Read `docs/TASK_TRACKER.md` for the current task, then its file in `docs/sprints/`.
2. Read the document for the area you will touch:

| Touching | Read first |
|---|---|
| Amounts, balances, posting, loans, vouchers, report figures | `docs/FINANCIAL_ENGINE.md` |
| SQL, migrations, Firestore documents | `docs/DATABASE_DESIGN.md` |
| Outbox, push, pull, conflicts, images | `docs/OFFLINE_SYNC.md` |
| Security rules, login, keys, export, deletion | `docs/SECURITY.md` |
| Firebase project or emulator | `docs/FIREBASE_SETUP.md` |
| Reminders | `docs/NOTIFICATION_SYSTEM.md` |
| Screens and components | `docs/UI_UX_GUIDELINES.md`, `docs/DESIGN_SYSTEM.md` |
| Folders, layers, new modules | `docs/SYSTEM_ARCHITECTURE.md` |
| Tests | `docs/TESTING_STRATEGY.md`, results in `docs/TEST_REPORT.md` |
| Builds, stores, versions | `docs/RELEASE_GUIDE.md` |
| A new dependency or a different approach | `docs/DECISIONS.md` |

3. Finish with the definition of done in `docs/DEVELOPMENT_GUIDELINES.md`, which includes updating the tracker and changelog.

## Stack

Expo Router · expo-sqlite with SQLCipher, hand-written SQL · Firebase JS SDK (Auth, Firestore, Storage) · Zustand for session and preferences · Zod at every boundary · local notifications · react-native-gifted-charts · Jest with `node:sqlite` and fast-check.

## Financial rules

Changing any of these needs the owner's explicit approval.

1. Money is an integer in minor units (paisa), type `Minor`. Parse text straight to an integer.
2. Every financial event is a balanced double-entry transaction made by `postTransaction()`. Debit positive, credit negative, sum zero.
3. Posted transactions are immutable. Edit = reversal + replacement. Delete = reversal. Only note, reference and receipts change in place.
4. Balances, loan outstanding and loan status are calculated from entries, never stored.
5. Transfers and loans are neither income nor expense.
6. `txn_date` is a local calendar date, `YYYY-MM-DD`, with no timezone conversion.

## Architecture rules

- `src/app` holds routes only; every file there becomes a screen.
- Imports point one way: `app → features → database → domain`. `domain` is pure TypeScript. Features do not import each other.
- SQL stays in `src/database`, Firebase imports in `src/services/firebase` and `src/services/synchronization`.
- Screens read SQLite through live queries. They never read Firestore or wait for the network.

## Offline and sync rules

- A write changes rows and inserts its outbox operation in the same SQL transaction, through `db.write()`.
- Write through `db.write()` in `src/database/database.ts`, which queues writes on one connection. `withExclusiveTransactionAsync()` opens a connection without the encryption key or foreign key enforcement.
- After any change in `src/services/synchronization`, run the simulator longer: `SIM_RUNS=1000 npx jest --selectProjects=logic --testPathPatterns simulator`.
- One user action is one operation with one `opId`, and applying it twice must change nothing.
- Order changes by the server sequence `seq`, not by device time.
- Rows that two offline devices may both create use the deterministic IDs in `docs/DATABASE_DESIGN.md` section 5.

## Firebase rules

- Client configuration comes from `EXPO_PUBLIC_*` in `.env.local`. Service account keys never enter this repository.
- Creating projects, deploying rules and enabling billing are the owner's actions or need their approval each time. Develop against the emulator.
- Rules change together with their emulator tests.

## Conventions

Files kebab-case, components PascalCase, hooks `use-*.ts`, tests `*.test.ts` beside the source, `snake_case` in SQL, `camelCase` in Firestore. Import through `@/`. User-visible text goes in `src/i18n`, always in English and Bangla. Names of accounts and categories pass through `useName()`; colors, spacing, fonts and durations come from the theme. Tappable things use `Button` or `Touchable`; a sliding thumb uses `useSlider`, and only deleting money records or all data uses `hold` of `confirm()`. Icons come from `scripts/make-icons.mjs`. The theme color can be any color, so text on it uses `onHero` or `onFill`, never white.

## Commands

| Command | Note |
|---|---|
| `npx @expo/agent-cli typecheck` / `lint` / `smoke --android` | Before declaring work done |
| `npm test` | Or `npx jest --selectProjects logic` (seconds, Node) and `ui` (jest-expo) |
| `npx expo start --web` | Browser preview for looking at screens. Development only: unencrypted and never shipped |
| `npm run test:auth` | Sign-in against the local emulator |
| `npm run test:rules` | Firestore rules; needs Java 21 on the PATH |

SQLCipher does not exist in Expo Go, where the encryption key is silently ignored. Check anything about encryption in a development build. The development machine runs Windows, so iOS builds go through EAS.
