# Decisions

Architecture decision log and the questions waiting for the owner. Add new decisions at the end of the list; when one changes, mark the old entry `Superseded by D-xx` and keep it.

**Phase 1 was approved by the owner on 2026-12-28.** All decisions below are `Accepted`, and the recommendation in each question is the accepted answer unless the Answer column says otherwise.

## Questions

| ID | Question | Recommendation (accepted 2026-12-28) | Needed before |
|---|---|---|---|
| Q-01 | Cloud Storage needs the Blaze plan and a billing card. Enable it, or keep receipts on the device only? | Enable Blaze with a budget alert. Until then receipts stay local and the upload queue waits. | Sprint 7 |
| Q-02 | Defer Firebase Cloud Messaging and use local notifications for loan reminders? | Yes (D-12) | Sprint 8 |
| Q-03 | Accept that editing or deleting a posted transaction is stored as a reversal, with corrections hidden from the normal history? | Yes (D-06) | Sprint 3 |
| Q-04 | Drop the web target from the starter? | Yes (D-17) | Sprint 1 |
| Q-05 | App display name, Android package and iOS bundle ID? They are permanent after the first store upload. | **Answer:** the name is "Expense Tracker". The ID is **still open**: development uses the placeholder `com.example.expensetracker`, which must be replaced before any store build. | Sprint 1 |
| Q-06 | Firestore region? It is permanent. | `asia-south1` (Mumbai) or `asia-southeast1` (Singapore), both near Bangladesh. Mumbai preferred. | Sprint 1 |
| Q-07 | Is iOS part of v1? It needs a paid Apple Developer membership, cloud builds and a physical iPhone, because this machine runs Windows. | Android first; keep the code iOS-ready | Sprint 1 |
| Q-08 | Google Sign-In? | After v1 (D-19) | Sprint 2 |
| Q-09 | Block the app until the email is verified? | No. Show a persistent banner; local use and sync continue. | Sprint 2 |
| Q-10 | The Firebase owner is a university account. Add a second owner? | Yes, a personal Google account, before any real data is stored | Sprint 1 |
| Q-11 | Insufficient-balance defaults? | Cash and mobile wallets block, bank and other warn, credit card blocks above its limit if one is set. Changeable per account. | Sprint 4 |
| Q-12 | Is Bangla in v1? | Yes. Strings are keyed from Sprint 1 and translated in Sprint 10. | Sprint 1 |
| Q-13 | Add an app lock (fingerprint or PIN)? | After v1, unless you want it for the first release | Sprint 10 |

## Decision log

### D-01 Keep Expo SDK 58 with Continuous Native Generation
The project already uses it, and it is React Native. A bare project would add native upkeep, and this machine has no Android or iOS toolchain. EAS cloud builds cover both platforms.

### D-02 Firebase JS SDK, not React Native Firebase
We need Auth, Firestore and Storage, and the JS SDK covers all three. Our own SQLite layer replaces Firestore's offline cache, which is the main advantage of the native SDK. React Native Firebase would add native code for no feature we use. **Cost:** no Crashlytics or Analytics. **Revisit if** those or FCM topics become requirements.

### D-03 expo-sqlite with hand-written SQL, no ORM
Integrity depends on triggers, CHECK constraints and aggregate queries, which are plain SQL either way. Drizzle's stable line is still 0.x with a 1.0 release candidate in progress, so adopting it now means a migration soon. Node's built-in `node:sqlite` runs the same SQL in tests. **Cost:** row types are written by hand and validated in repository tests.

### D-04 Encrypt the local database with SQLCipher
Financial data should not be readable from a copied file. SQLCipher is not in Expo Go, where `PRAGMA key` is silently ignored, so opening the database checks `PRAGMA cipher_version`. Release builds refuse to run unencrypted; development in Expo Go may, with test data only.

### D-05 Double-entry ledger as the engine for everything
**Alternatives:** a `balance` column updated by each feature, or single-entry transactions with signs.
With double entry, income, expense, transfer, opening balance, voucher and loan are the same operation with different accounts. "Loans are not income" and "transfers are not expenses" follow from the structure instead of from filters in every report. One check, sum = 0, covers all of them.
**Cost:** more concepts for developers. Users never see debits and credits outside journal vouchers.

### D-06 Posted transactions are immutable; corrections are reversals
Editing the amount, date, account or category writes a reversal of the original and a replacement, atomically. Deleting writes only the reversal. Notes, references and receipts stay directly editable. This gives the audit trail and turns most sync conflicts into appends. The reversal keeps the original's date, so past reports are corrected rather than distorted.

### D-07 One `ledger_accounts` table for accounts, categories and system accounts
Each entry needs one real foreign key. Two tables would need a polymorphic reference or two nullable columns on every line. The UI and repositories still present accounts and categories separately.

### D-08 Balances are derived, never stored
A stored balance can drift, and drift is the bug users never forgive. Measured with the real schema on a desktop at 50,000 transactions: all accounts with balances 9 ms, first history page 1 ms, month totals 24 ms, history 2,000 rows deep 59 ms, text search with few matches 100 ms. **Revisit if** a mid-range phone takes more than 50 ms at that size; then add a cache maintained by trigger and checked against the sum.

### D-09 One Firestore document per transaction, lines embedded
It is atomic by nature, costs one write, and security rules can check the balance. Limits a transaction to 10 lines because rules cannot loop.

### D-10 Operation outbox, receipts and a per-user sequence
Each user action is one operation applied in one Firestore transaction together with a receipt, so retries are harmless. A per-user counter orders changes, so pulls never depend on device clocks. **Alternatives:** Firestore's own offline cache (no visible queue, last-write-wins, no multi-document conflict handling), or timestamps as cursor (can miss late commits). **Cost:** two extra writes per operation.

### D-11 Conflict policy depends on the kind of data
Facts are append-only and never overwritten. Descriptive records merge field by field. See OFFLINE_SYNC section 5.

### D-12 Local scheduled notifications for loan reminders; FCM deferred
The due date is already on the phone, and local notifications work offline and with the app closed. FCM would need Cloud Functions, therefore Blaze, and cannot reach an offline phone. **Cost:** each signed-in device notifies independently. Full comparison in NOTIFICATION_SYSTEM.md. This departs from the brief's stack, so it needs approval (Q-02).

### D-13 Zustand for app state, SQLite live queries for data
Redux Toolkit's strengths (large shared state, middleware, devtools) do not apply when the database is the source of truth. Zustand holds only session, sync status and preferences. Records are never copied into a store.

### D-14 Zod for validation, no form library
Zod validates forms and every document received from Firestore. Forms are short. React Hook Form depends on proxy-based state that has a history of problems with the React Compiler, which this project enables. **Revisit if** form code starts repeating beyond the shared `useForm` hook.

### D-15 `react-native-gifted-charts`, wrapped
`victory-native` 45 requires Skia 2.15.5 or later, while Expo SDK 58 pins 2.14.0, so it cannot be installed cleanly. Gifted Charts uses `react-native-svg`, which Expo supports. All use goes through `components/charts`, so it can be replaced.

### D-16 One database file per user
Isolation comes from the file, not from a `WHERE user_id` that a query could forget. Switching users opens another file.

### D-17 Web is out of scope
On web, SQLite needs special server headers and has no encryption. The brief asks for a mobile app. The starter's web files were removed in Sprint 1. **Amended 2026-12-28:** `expo start --web` still works in development, because this machine has no emulator and screens need to be looked at. It is unencrypted, and `app.config.ts` removes web from preview and production builds.

### D-18 Move the ledger engine to Sprint 3 and try sync early
Opening balances (Sprint 3) and transactions (Sprint 4) need the ledger. Building them first would mean rewriting them. Sprint 5 keeps vouchers, corrections UI and reconciliation. A one-transaction sync round trip in Sprint 3 tests the riskiest design before six sprints depend on it.

### D-19 Google Sign-In after v1
It needs native code, signing fingerprints for every build type and account-linking rules. On iOS, offering it also brings Apple's rule about an equivalent privacy-preserving login. Email and password is enough to launch, and it can be added without data changes.

### D-20 Tests run in Node against real SQLite
Ledger and sync tests run migration SQL in `node:sqlite` with property-based tests (`fast-check`). No mocks of the database. `jest-expo` covers components; the Firebase emulator covers rules.

### D-21 Look and feel closer to bKash
Requested by the owner on 2026-12-28. The app uses a solid colored header with a white tap-to-see balance pill, a white grid of round action icons, white cards and a bottom bar. A vivid magenta (`#D4145F`) is the default theme, after the owner asked for this look twice. It is close to, but not the same as, bKash's own pink, and the logo, icons and artwork stay our own, because a finance app that could be mistaken for bKash risks store rejection and a trademark complaint. Home follows the same pattern: a sliding balance pill and four icons per row.

### D-22 Dates are picked in our own calendar
A month grid of about 100 lines, instead of a native picker. It follows the theme and text size, shows Bangla digits, looks the same on both platforms and works in the browser preview.

### D-23 Charts: bars, a line and ranked rows, in blue and orange
Two charts use the library from D-15, behind `components/charts`. Categories are ranked rows instead of a donut. Income and expense are blue and orange in charts because green and red cannot be told apart by many color-blind people. Amounts in text keep green and red, where the sign and the label carry the meaning.

### D-24 Only currency and default account sync as settings
Language, date format, first day of the week, appearance and reminders belong to the device. Some are needed before sign-in, and people do choose them per device. The currency must be the same everywhere, and it is locked by the database after the first transaction.

### D-25 Budget alerts are messages in the app
They happen while the user is saving an expense, so a system notification would only repeat what is on screen.

### D-26 No over-the-air updates in version 1
`expo-updates` is not installed. Every change goes through a store build. An update that could change ledger or sync code without a review is a risk we do not need yet. **Revisit** when a quick fix is needed more often than once a month.

### D-27 Icons are vector shapes, not characters of a font
`expo-symbols` draws Android icons as text. They grow with the phone's font size and carry the text's padding, so they left the center of their box. `Icon` now draws shapes with `react-native-svg`, taken from the filled Material Symbols by `scripts/make-icons.mjs`, which centers each one. iOS shows the same icons. Only the tab bar, which the phone draws itself, still names icons of the system sets.

### D-28 Any theme color, with readable text
The user can pick any color. The header and filled buttons use it exactly, with white or black text on it. Small text and icons take its nearest shade with a contrast of 4.5. The choice stays on the device (D-24).

### D-29 Our own tab bar instead of the system's
One bar looks the same on both platforms, and the browser preview shows the real one. It is full width with a thin top border, line icons, a filled icon for the open tab, and the header color behind the phone's own navigation. This replaces the note about the tab bar in D-27. A floating glass pill was tried first and rejected by the owner on 2027-01-02.

### D-30 bKash layout, blur and physical motion
Requested by the owner on 2027-01-02: ten interaction principles, listed in DESIGN_SYSTEM section 4, and the look of the bKash app, from two screenshots. We follow its structure and measurements: flat header, white round header buttons, small radii with thin borders, a round content sheet only on Home, shortcuts that blur out into "Show more", a side menu, and a confirmation panel with an arch to hold. As in D-21, its logo, exact pink and artwork stay out; the arch shows our wallet icon and the header our own skyline. `expo-blur` is new and native, so it needs a new build. Blur needs Android 12; older versions show a plain fade.

### D-31 Settings is a menu, not a tab
The owner asked for a drawer that does not cover the page. It opens from Home, as in bKash. **Cost:** from another tab, settings are one tap further away. Sync status moved into it, and the menu button counts open questions.
