# Sprint 3: Ledger Engine, Accounts and Categories

| | |
|---|---|
| **Status** | Code complete; open checks are listed in the tracker |
| **Objective** | A proven ledger with accounts and categories on top, and early evidence that the sync design works. |
| **Estimated duration** | 45–75 min |
| **Depends on** | Sprint 2; Q-03, Q-11 |
| **Needed from the owner** | None beyond review |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S03-01 | P0 | Create migration 1 | Tables, triggers and views from DATABASE_DESIGN; port the Phase 1 scenarios to tests | – |
| S03-02 | P0 | Build the posting engine | Line builders, validation, reversal, replacement | S03-01 |
| S03-03 | P0 | Write operations to the outbox | Same SQL transaction, operation type | S03-02 |
| S03-04 | P0 | Test ledger invariants with random operations | fast-check | S03-02 |
| S03-05 | P0 | Build accounts | List, add, edit, details, archive, opening balance, include in total | – |
| S03-06 | P0 | Build categories | List, add, edit, archive, blocked delete, icon and color pickers | – |
| S03-07 | P0 | Prove sync with one transaction | Rules, push with receipt, pull into a second database, on the emulator | S03-03 |
| S03-08 | P1 | Add the integrity check | – | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] No code path can store an unbalanced transaction
- [x] Balances equal the ledger sum after random operation sequences
- [x] A category in use cannot be deleted
- [x] An account with money cannot be archived
- [x] One transaction travels to a second database, and a repeated push has no effect

## Testing

- All invariants in FINANCIAL_ENGINE section 9 that apply to one device
- Rule tests: other user, unbalanced, changed amount, reused reversal

## Deliverables

- domain/ledger, migration 1, accounts and categories, tested rules

## Risks

- The sync spike disproves part of the design: the reason it is here and not in Sprint 7
