# Sprint 9: Dashboard, Reports and Budgets

| | |
|---|---|
| **Status** | Code complete; CSV not yet opened in Excel |
| **Objective** | Clear answers to where the money went and what is left. |
| **Estimated duration** | 50–80 min |
| **Depends on** | Sprints 5 and 6 |
| **Needed from the owner** | Compare reports with own records |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S09-01 | P0 | Write report queries | Daily, weekly, monthly, yearly, category, account, loans, cash flow | – |
| S09-02 | P0 | Complete Home | All requested figures, chart, reminders | – |
| S09-03 | P0 | Build report screens | Period picker, comparison, drill-down to transactions | S09-01 |
| S09-04 | P1 | Wrap the chart library | Four chart types, table view, screen reader summary | – |
| S09-05 | P1 | Build budgets | Overall and category, progress, history, 80% and 100% alerts | – |
| S09-06 | P1 | Export CSV | Current filters, UTF-8 for Excel, safe cells | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] Every report total can be reproduced from the listed transactions
- [x] Transfers, loans and corrections do not appear as income or expense
- [x] Changing a past transaction changes that period
- [ ] CSV opens in Excel with Bangla text intact

## Testing

- Report math against a fixed data set
- Week and month limits
- Budget changes by month

## Deliverables

- dashboard, reports, budgets, export

## Risks

- Chart library problems on SDK 58: replaceable behind the wrapper
