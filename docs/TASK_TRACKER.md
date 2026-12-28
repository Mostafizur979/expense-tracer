# Task Tracker

The single place for task status. Subtasks and acceptance criteria are in [sprints/](sprints/).

**Sprints 1 to 10:** code complete · **Sprints 11 and 12:** done as far as possible without a phone, a JDK and the owner's accounts · **Tasks:** 93 · **Next:** a development build on a phone (S01-03), JDK 21 for the rule tests (S03-07, S07-05), a Firebase project

Status values: Not started, In progress, Blocked (say why), Waiting for owner, Done. "Done" means the definition of done in DEVELOPMENT_GUIDELINES is met.
Priority: P0 the sprint fails without it, P1 expected, P2 may move to a later sprint.

## Sprint 0: Requirements and Architecture

| ID | Priority | Task | Status |
|---|---|---|---|
| S00-01 | P0 | Inspect the existing project | Done |
| S00-02 | P0 | Analyze requirements | Done |
| S00-03 | P0 | Design architecture, schemas, ledger and sync | Done |
| S00-04 | P0 | Write documentation, CLAUDE.md, roadmap and tracker | Done |
| S00-05 | P0 | Owner reviews and answers the open questions | Done |

## Sprint 1: Project Foundation

| ID | Priority | Task | Status |
|---|---|---|---|
| S01-01 | P0 | Set identifiers and environment | Done, with a placeholder app ID (Q-05 open) |
| S01-02 | P0 | Set up lint, tests and scripts | Done |
| S01-03 | P0 | Build a development client | Blocked: needs the owner's Expo sign-in and a phone |
| S01-04 | P0 | Create the database client | Done in tests; encryption not yet verified on a phone |
| S01-05 | P0 | Build the theme and font system | Done |
| S01-06 | P0 | Build base components | Done for what is used; the rest is built with its feature |
| S01-07 | P0 | Create the navigation shell | Done; not yet seen on a phone |
| S01-08 | P1 | Initialize Firebase | Written; not verified, needs the Firebase project |
| S01-09 | P1 | Create domain basics | Done |
| S01-10 | P1 | Add the text dictionary | Done |
| S01-11 | P2 | Remove starter screens and web files | Done |

## Sprint 2: Authentication and Profile

| ID | Priority | Task | Status |
|---|---|---|---|
| S02-01 | P0 | Build register, login and logout | Done; tested with the local emulator, not yet with a real Firebase project |
| S02-02 | P0 | Protect routes | Done |
| S02-03 | P0 | Add password reset and email verification | Done; real emails not yet seen |
| S02-04 | P0 | Seed a new user | Done |
| S02-05 | P1 | Build profile screens | Done |
| S02-06 | P1 | Support offline start | Done; not yet tried on a phone |

## Sprint 3: Ledger Engine, Accounts and Categories

| ID | Priority | Task | Status |
|---|---|---|---|
| S03-01 | P0 | Create migration 1 | Done |
| S03-02 | P0 | Build the posting engine | Done |
| S03-03 | P0 | Write operations to the outbox | Done |
| S03-04 | P0 | Test ledger invariants with random operations | Done |
| S03-05 | P0 | Build accounts | Done |
| S03-06 | P0 | Build categories | Done |
| S03-07 | P0 | Prove sync with one transaction | Proof passes with an in-memory server. Blocked: rules and Firestore tests are written but need a JDK |
| S03-08 | P1 | Add the integrity check | Done |

## Sprint 4: Financial Transactions

| ID | Priority | Task | Status |
|---|---|---|---|
| S04-01 | P0 | Build the income and expense form | Done |
| S04-02 | P0 | Apply balance rules | Done |
| S04-03 | P0 | Build transfers | Done |
| S04-04 | P0 | Build details, edit and delete | Done |
| S04-05 | P0 | Build the history screen | Done |
| S04-06 | P1 | Attach receipts | Done; gallery tried in the browser preview, camera and phone storage not yet |
| S04-07 | P1 | Build a first Home | Done |
| S04-08 | P1 | Warn about likely duplicates | Done |
| S04-09 | P1 | Measure with 50,000 transactions on a phone | Measured on a desktop only; needs a phone |

## Sprint 5: Journal Voucher and Ledger Tools

| ID | Priority | Task | Status |
|---|---|---|---|
| S05-01 | P0 | Build the voucher form | Done |
| S05-02 | P0 | Generate voucher numbers | Done |
| S05-03 | P0 | Build voucher list and details | Done |
| S05-04 | P1 | Add balance correction | Done |
| S05-05 | P1 | Build the account ledger view | Done |
| S05-06 | P1 | Extend random tests to vouchers and corrections | Done |

## Sprint 6: Loan Management

| ID | Priority | Task | Status |
|---|---|---|---|
| S06-01 | P0 | Build contacts | Done |
| S06-02 | P0 | Create loans in both directions | Done |
| S06-03 | P0 | Record repayments | Done |
| S06-04 | P0 | Derive status | Done |
| S06-05 | P0 | Build list and details | Done |
| S06-06 | P1 | Edit and cancel loans | Done |
| S06-07 | P1 | Settle with write-off or forgiveness | Done |

## Sprint 7: Offline Synchronization

| ID | Priority | Task | Status |
|---|---|---|---|
| S07-01 | P0 | Complete push for all operation kinds | Done |
| S07-02 | P0 | Complete pull | Done |
| S07-03 | P0 | Resolve conflicts | Done |
| S07-04 | P0 | Build the multi-device simulator | Done |
| S07-05 | P0 | Extend and test the rules | Rules and tests written. Blocked: running them needs a JDK |
| S07-06 | P1 | Schedule sync | Done; background task not yet tried on a phone |
| S07-07 | P1 | Build sync status and review screens | Done |
| S07-08 | P1 | Upload and download images | Written, queue tested. Not verified: needs Cloud Storage (Blaze) |
| S07-09 | P1 | Handle logout, new device and rebuild | Done |

## Sprint 8: Notifications and Reminders

| ID | Priority | Task | Status |
|---|---|---|---|
| S08-01 | P0 | Write the reminder planner | Done |
| S08-02 | P0 | Schedule the difference | Done; not yet tried on a phone |
| S08-03 | P0 | Ask for permission and create channels | Done; not yet tried on a phone |
| S08-04 | P1 | Build the notification list | Done |
| S08-05 | P1 | Add preferences | Done |
| S08-06 | P2 | Replan on timezone change and after sync | Done |

## Sprint 9: Dashboard, Reports and Budgets

| ID | Priority | Task | Status |
|---|---|---|---|
| S09-01 | P0 | Write report queries | Done |
| S09-02 | P0 | Complete Home | Done |
| S09-03 | P0 | Build report screens | Done |
| S09-04 | P1 | Wrap the chart library | Done, with bars, a line and ranked rows (D-23) |
| S09-05 | P1 | Build budgets | Done |
| S09-06 | P1 | Export CSV | Done; please open one in Excel |

## Sprint 10: Settings and Personalization

| ID | Priority | Task | Status |
|---|---|---|---|
| S10-01 | P0 | Build appearance settings | Done |
| S10-02 | P0 | Build general settings | Done |
| S10-03 | P0 | Build data management | Done |
| S10-04 | P0 | Add account deletion | Written; interruption tested with a simulated server and sign-in with the emulator. Not tried with a real project |
| S10-05 | P1 | Add Bangla | Done; waiting for the owner to review the Bangla text |
| S10-06 | P1 | Collect notification settings | Done |

## Sprint 11: Testing and Quality Assurance

| ID | Priority | Task | Status |
|---|---|---|---|
| S11-01 | P0 | Run long random tests | Done: 1,200 sync histories |
| S11-02 | P0 | Automate the main journeys | Written in `.maestro/`. Blocked: needs a phone or emulator with a development build |
| S11-03 | P0 | Review security | Done except the rules and encryption, which need a JDK and a phone |
| S11-04 | P0 | Test on several phones | Blocked: needs phones |
| S11-05 | P1 | Measure performance | Desktop done, one problem fixed. Phone blocked |
| S11-06 | P1 | Check accessibility | Automated part done. TalkBack blocked: needs a phone |
| S11-07 | P1 | Fix what was found | Done for what was found |

## Sprint 12: Release Preparation

| ID | Priority | Task | Status |
|---|---|---|---|
| S12-01 | P0 | Set up production | Waiting for owner: Firebase project and Expo account |
| S12-02 | P0 | Create icon, splash and store images | Icon, splash and store graphic done. Screenshots need a phone |
| S12-03 | P0 | Publish the privacy policy and deletion page | Drafts in `store/`. Waiting for owner: contact details, review and a place to publish |
| S12-04 | P0 | Build and check Android | Waiting for owner: final app ID, signing, Play account |
| S12-05 | P1 | Build and check iOS | Waiting for owner (Q-07) |
| S12-06 | P1 | Write release and rollback steps | Done |
| S12-07 | P0 | Run final acceptance | Not started: after the store build |
