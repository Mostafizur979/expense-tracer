# System Architecture

## 1. Technology stack

Versions marked "SDK" are resolved by `npx @expo/agent-cli install`. Reasons are in [DECISIONS.md](DECISIONS.md).

| Concern | Choice | Decision |
|---|---|---|
| Framework | Expo SDK 58, React Native 0.88, TypeScript 6 strict (existing) | D-01 |
| Navigation | Expo Router with native tabs (existing) | |
| Local database | `expo-sqlite` with SQLCipher, hand-written SQL | D-03, D-04 |
| Backend | Firebase JS SDK: Auth, Firestore, Storage | D-02 |
| App state | Zustand | D-13 |
| Validation | Zod | D-14 |
| Lists | React Native `FlatList`; enough at 50 rows per page | |
| Charts | `react-native-gifted-charts` with `react-native-svg` | D-15 |
| Notifications | `expo-notifications`, local scheduling | D-12 |
| Connectivity, background | `expo-network`, `expo-background-task` | |
| Secrets, IDs, files, images | `expo-secure-store`, `expo-crypto`, `expo-file-system`, `expo-image-picker`, `expo-image-manipulator`, `expo-sharing` | |
| Tests | `jest-expo`, `node:sqlite`, `fast-check`, Firebase emulator, Maestro | D-20 |

**Development build:** required from Sprint 1 for SQLCipher. Expo Go stays usable for quick UI work with test data.

## 2. Layers

```mermaid
flowchart TD
  R[src/app: routes] --> F[features: screens, hooks, components]
  F --> DO[domain: pure rules]
  F --> DB[database: repositories, live queries]
  DB --> DO
  SY[services/synchronization] --> DB
  SY --> FB[services/firebase]
  NO[services/notifications] --> DB
  ST[services/storage] --> FB
```

| Layer | Contains | May import |
|---|---|---|
| `src/app` | Route files that render a feature screen, layouts, guards | features, providers |
| `features/*` | Screens, feature components, hooks, commands | domain, database, components, services by public function |
| `domain` | Money, dates, posting rules, loan status, report math. Pure TypeScript, no React, Expo or I/O. | nothing |
| `database` | Client, migrations, repositories, outbox insertion | domain |
| `services/*` | Firebase, sync, notifications, image files | database, domain |
| `components` | Shared UI with no business knowledge | theme |

A feature does not import from another feature. Shared rules move to `domain`, shared UI to `components`.

## 3. Folder structure

```
src/
├── app/                      Expo Router routes only
│   ├── _layout.tsx           providers, database gate, auth guards
│   ├── (auth)/               login, register, forgot-password
│   └── (app)/
│       ├── (tabs)/           index (Home), transactions, loans, reports, settings
│       ├── entry/            income, expense, transfer, voucher (modals)
│       ├── transaction/[id].tsx
│       ├── account/          list, [id], edit
│       ├── category/         list, edit
│       ├── loan/             [id], new, repay
│       ├── contact/          list, [id], edit
│       ├── report/list           transactions behind a figure
│       ├── settings/         appearance, general, notifications, data
│       └── budget/, notifications, profile, sync, delete-account
├── components/               common/, forms/, finance/, layout/, charts/
├── features/                 auth, profile, dashboard, accounts, categories,
│                             transactions, loans, budgets, reports, notifications, settings
├── domain/                   money, dates, ledger, loans, reports, budgets
├── database/                 database.ts, open.ts, migrate.ts, device-store.ts, use-live-query.ts,
│                             migrations/, repositories/, testing/
├── services/                 firebase/, synchronization/, notifications/, storage/, export/
├── store/                    Zustand: session, sync status, preferences
├── theme/                    tokens, palettes, fonts, useTheme
├── i18n/                     en.ts, bn.ts
├── constants/   hooks/   utils/
firebase/                     firestore.rules, storage.rules, rule tests
.maestro/                     journeys for a real device
store/                        artwork, listing, privacy policy and deletion page
docs/
```

Changes from the proposed structure:

| Proposed | Now | Why |
|---|---|---|
| `src/app/navigation`, `providers`, `configuration` | Route files, `src/providers`, `src/constants` | Expo Router turns every file in `src/app` into a route |
| `features/income`, `expenses`, `transactions`, `journal-vouchers` | `features/transactions` | One form and one posting function, with different options |
| `features/contacts` | Inside `features/loans` | Contacts exist only for loans |
| `types/` | Types live beside their module | A global types folder collects unrelated code |
| `database/schemas` | Inside `migrations` and repositories | The SQL is the schema |
| No `domain/` | Added | Financial rules need to run without React or a device |

Folders are created when first needed.

## 4. Main flows

**Write:** screen → feature command → domain validates and builds lines → repository opens one SQL transaction → rows and outbox entry → commit → affected tables are announced → live queries refresh → sync is requested.

**Read:** `useLiveQuery(sql, params, tables)` runs a query and reruns it after a commit that touched one of its tables. Lists load 50 rows and grow by 50 while scrolling, with the same live query.

**Start:** splash → read session → open that user's database (cipher check, key, migrations) → theme and language → route guard → dashboard → sync in the background. The dashboard does not wait for the network.

**Session:** Firebase Auth persistence uses a small storage adapter over an encrypted device-level database, because the session JSON can exceed the size SecureStore handles reliably. An expired token never blocks local use; it only pauses sync.

## 5. State ownership

| State | Owner |
|---|---|
| Financial and reference data | SQLite |
| Session, sync status | Zustand, rebuilt at start |
| Appearance, language | `device.db`, mirrored in Zustand for synchronous reads |
| Synced preferences | `settings` table |
| Form input, open sheets | Component state |
| Filters | Route parameters |

## 6. Errors

- Domain functions return typed results for expected failures such as insufficient balance. Exceptions are for defects.
- Every route has an error boundary with Retry.
- Database open or migration failure opens a recovery screen, never an empty dashboard.
- Error text and logs contain no amounts, names, notes or tokens.

## 7. Performance

- Balances are aggregated in SQL using covering indexes. Measured on a desktop at 50,000 transactions: all balances about 8 ms, first history page and one-month category report about 1 ms or less. Phones are slower, so Sprint 4 repeats the measurement on a device.
- Period reports start from the days, not from the categories (`CROSS JOIN` in `reports.ts`). SQLite's own choice read every record of a category: 60 ms instead of 1 ms for a month. `PERF=1 npx jest --selectProjects=logic --testPathPatterns performance` measures all of them.
- Images are resized before saving, and thumbnails are used in lists.
- React Compiler handles memoization; manual `useMemo` needs a measured reason.

## 8. Environments

| Environment | Firebase | Build |
|---|---|---|
| Local tests | Emulator | none |
| Development | `dev` project | development build, separate app ID suffix so it installs beside the release |
| Production | `prod` project | store build |
