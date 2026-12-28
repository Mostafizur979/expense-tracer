# Sprint 4: Financial Transactions

| | |
|---|---|
| **Status** | Code complete; open checks are listed in the tracker |
| **Objective** | Daily use: record income, expenses and transfers, and find them again. |
| **Estimated duration** | 50–80 min |
| **Depends on** | Sprint 3 |
| **Needed from the owner** | Try daily entry on a phone |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S04-01 | P0 | Build the income and expense form | Amount, category, account, date, note, double-tap safety | – |
| S04-02 | P0 | Apply balance rules | block, warn, allow, card limit | S04-01 |
| S04-03 | P0 | Build transfers | Optional fee, card bill payment | – |
| S04-04 | P0 | Build details, edit and delete | Correction wording, history chain | – |
| S04-05 | P0 | Build the history screen | Search, all filters, pages of 50, grouped by date | – |
| S04-06 | P1 | Attach receipts | Camera and gallery, resize, viewer, stored locally | – |
| S04-07 | P1 | Build a first Home | Balance, hide/reveal, quick actions, recent list | – |
| S04-08 | P1 | Warn about likely duplicates | – | – |
| S04-09 | P1 | Measure with 50,000 transactions on a phone | Record the result in D-08 | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] Income, expense and transfer update balances at once, also offline
- [x] A transfer never changes income or expense
- [x] Editing an amount corrects the balance and keeps the history
- [ ] Filters combine correctly and scrolling is smooth with 50,000 rows
- [x] Insufficient balance behaves according to the account policy

## Testing

- Form validation
- Edit and delete sequences
- Filter queries
- Fee posting

## Deliverables

- transactions feature, first Home

## Risks

- Date picker and keyboard behavior differ by platform
- Image memory use on cheap phones
