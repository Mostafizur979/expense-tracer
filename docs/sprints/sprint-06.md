# Sprint 6: Loan Management

| | |
|---|---|
| **Status** | Code complete |
| **Objective** | Track who owes what, with balances that always match the money. |
| **Estimated duration** | 40–60 min |
| **Depends on** | Sprint 4 |
| **Needed from the owner** | Try real loan cases |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S06-01 | P0 | Build contacts | Add, edit, search, archive, details with totals | – |
| S06-02 | P0 | Create loans in both directions | All fields, existing-loan option | – |
| S06-03 | P0 | Record repayments | Partial, full, limit to outstanding, reverse | – |
| S06-04 | P0 | Derive status | All six states | S06-02 |
| S06-05 | P0 | Build list and details | Search, filters, progress, history | – |
| S06-06 | P1 | Edit and cancel loans | Rules for principal and repayments | – |
| S06-07 | P1 | Settle with write-off or forgiveness | – | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] Receiving, giving and repaying loans change the right account and never count as income or expense
- [x] Outstanding equals principal minus repayments in every test
- [x] A repayment above the outstanding amount is refused
- [x] One contact can be lender and borrower
- [x] A loan due yesterday is Overdue, one due today is not

## Testing

- Status table by example
- Random loan sequences
- Contact totals

## Deliverables

- loans feature with contacts

## Risks

- Users expect interest or installments: stated as out of v1
