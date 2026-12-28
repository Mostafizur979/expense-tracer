# Sprint Roadmap

| Sprint | Result | Estimate | Depends on | Status |
|---|---|---|---|---|
| [0. Requirements and Architecture](sprints/sprint-00.md) | Agree on what is built and how, before any feature code. | Done in Phase 1 | None | Done |
| [1. Project Foundation](sprints/sprint-01.md) | An app shell that starts on a phone with an encrypted database, theme, navigation and tests. | 40–60 min | Sprint 0 approved; Q-04, Q-05, Q-06, Q-07, Q-10, Q-12 | In progress |
| [2. Authentication and Profile](sprints/sprint-02.md) | Users can create an account, return to it offline, and manage their profile. | 30–50 min | Sprint 1; Q-08, Q-09 | Code complete |
| [3. Ledger Engine, Accounts and Categories](sprints/sprint-03.md) | A proven ledger with accounts and categories on top, and early evidence that the sync design works. | 45–75 min | Sprint 2; Q-03, Q-11 | Code complete |
| [4. Financial Transactions](sprints/sprint-04.md) | Daily use: record income, expenses and transfers, and find them again. | 50–80 min | Sprint 3 | Code complete |
| [5. Journal Voucher and Ledger Tools](sprints/sprint-05.md) | Accounting-style entries, reversals and reconciliation for advanced users. | 25–40 min | Sprint 4 | Code complete |
| [6. Loan Management](sprints/sprint-06.md) | Track who owes what, with balances that always match the money. | 40–60 min | Sprint 4 | Code complete |
| [7. Offline Synchronization](sprints/sprint-07.md) | Several devices agree on the same ledger, whatever happens to the network. | 75–120 min | Sprints 3 to 6; Q-01 | Code complete |
| [8. Notifications and Reminders](sprints/sprint-08.md) | Users hear about loans before and when they are due. | 25–40 min | Sprint 6; Q-02 | Code complete |
| [9. Dashboard, Reports and Budgets](sprints/sprint-09.md) | Clear answers to where the money went and what is left. | 50–80 min | Sprints 5 and 6 | Code complete |
| [10. Settings and Personalization](sprints/sprint-10.md) | Complete settings, Bangla, and control over personal data. | 25–40 min | Sprints 7 to 9; Q-12, Q-13 | Code complete |
| [11. Testing and Quality Assurance](sprints/sprint-11.md) | Evidence that the app is correct, fast, secure and accessible. | 60–100 min | Sprint 10 | Waits for phone, JDK and owner |
| [12. Release Preparation](sprints/sprint-12.md) | A signed production app ready for the stores. | 20–40 min | Sprint 11; Q-05, Q-07 | Waits for phone, JDK and owner |

## About the estimates

They are Claude's working time to write, test and fix the code: about 8 to 13 hours for Sprints 1 to 12. They are rough and get corrected after Sprint 1.

They leave out everything that depends on other people or services: your reviews and answers, console and store setup, cloud build queues, testing on real phones and store review. These will decide the calendar date, not the coding.

## Changes from the proposed plan

| Change | Reason |
|---|---|
| The ledger engine moves from Sprint 5 to Sprint 3 | Opening balances and all transactions are built on it (D-18) |
| Outbox writing starts in Sprint 3 | Every later feature is then ready for sync without rework |
| A one-transaction sync proof is added to Sprint 3 | Tests the riskiest design before six sprints rely on it |
| Sprint 5 keeps vouchers and adds balance correction | The engine is no longer part of it |
| A first Home appears in Sprint 4 | The app is usable daily from then on |
| Security rules are tested from Sprint 3 | Not left to the final test sprint |
| Account deletion is added to Sprint 10 | Required by Google Play |

## Order and checkpoints

```mermaid
flowchart LR
  S0 --> S1 --> S2 --> S3 --> S4 --> S5 --> S9 --> S10 --> S11 --> S12
  S4 --> S6 --> S7 --> S10
  S5 --> S7
  S6 --> S8 --> S10
  S6 --> S9
```

Work runs one sprint at a time. After Sprint 6, Sprints 7, 8 and 9 can change order.

- **After Sprint 3:** the ledger and the sync proof hold. If not, the design changes here.
- **After Sprint 6:** complete for one phone. A reasonable point for private use, with data only on that phone.
- **After Sprint 7:** safe for real data on several devices.
- **After Sprint 10:** feature complete.

## End of every sprint

Acceptance criteria checked, tests passing, documents and tracker updated, short demo, and your approval before the next sprint starts.
