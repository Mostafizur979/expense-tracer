# Sprint 1: Project Foundation

| | |
|---|---|
| **Status** | In progress |
| **Objective** | An app shell that starts on a phone with an encrypted database, theme, navigation and tests. |
| **Estimated duration** | 40–60 min |
| **Depends on** | Sprint 0 approved; Q-04, Q-05, Q-06, Q-07, Q-10, Q-12 |
| **Needed from the owner** | Create the Firebase dev project, sign in to Expo and Firebase, install JDK 21, install the development build on a phone |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S01-01 | P0 | Set identifiers and environment | App name, package, bundle ID, dev suffix, .env.example, validated config | – |
| S01-02 | P0 | Set up lint, tests and scripts | ESLint, Jest, node:sqlite driver check, npm test | – |
| S01-03 | P0 | Build a development client | EAS profile, SQLCipher enabled, cipher_version check on device | – |
| S01-04 | P0 | Create the database client | Key handling, pragmas, write mutex, migration runner, useLiveQuery | S01-02 |
| S01-05 | P0 | Build the theme and font system | Tokens, six palettes, light/dark/system, persisted preferences | – |
| S01-06 | P0 | Build base components | common, forms and layout groups | – |
| S01-07 | P0 | Create the navigation shell | Five tabs, modal group, auth group, error boundaries | – |
| S01-08 | P1 | Initialize Firebase | Memory cache, auth adapter, verify persistence after restart, emulator config | – |
| S01-09 | P1 | Create domain basics | Minor, LocalDate, parse and format, Bangla digits, with tests | – |
| S01-10 | P1 | Add the text dictionary | Typed keys, English complete | – |
| S01-11 | P2 | Remove starter screens and web files | After Q-04 | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [ ] The development build opens to the tab shell on an Android phone
- [ ] cipher_version returns a value, and the copied database file is unreadable
- [ ] Theme and font survive a restart
- [ ] A test Firebase session survives a restart
- [x] npm test, typecheck and lint are clean

## Testing

- Money and date unit tests
- Migration runner: fresh, upgrade, failure rolls back
- Component tests for the form fields

## Deliverables

- App shell, database client, theme, component set, test setup

## Risks

- Firebase auth persistence fails on SDK 58: isolated in one adapter file
- EAS queue times and credentials
- iOS stays unverified without an Apple account
