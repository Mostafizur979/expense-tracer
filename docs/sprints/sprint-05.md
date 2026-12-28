# Sprint 5: Journal Voucher and Ledger Tools

| | |
|---|---|
| **Status** | Code complete |
| **Objective** | Accounting-style entries, reversals and reconciliation for advanced users. |
| **Estimated duration** | 25–40 min |
| **Depends on** | Sprint 4 |
| **Needed from the owner** | None beyond review |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S05-01 | P0 | Build the voucher form | Simple debit/credit mode, multi-line mode, live difference | – |
| S05-02 | P0 | Generate voucher numbers | Device code, sequence | – |
| S05-03 | P0 | Build voucher list and details | Derived status, reference, receipt, reverse | – |
| S05-04 | P1 | Add balance correction | Enter the real balance, preview, post the difference | – |
| S05-05 | P1 | Build the account ledger view | Running balance, corrections toggle | – |
| S05-06 | P1 | Extend random tests to vouchers and corrections | – | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] An unbalanced voucher cannot be saved, and the form shows the difference
- [x] System accounts cannot be selected
- [x] A reversed voucher restores all balances and shows Reversed
- [x] A balance correction does not appear as income or expense

## Testing

- 2 to 10 lines
- Number format and sequence
- Correction in both directions

## Deliverables

- Voucher and reconciliation screens

## Risks

- Debit and credit confuse casual users: keep them out of other screens
