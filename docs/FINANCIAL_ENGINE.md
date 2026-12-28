# Financial Engine

The rules every money-related feature follows. The database enforces the ones marked **[DB]** through the triggers in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## 1. Model

Every financial event is a **transaction** with 2 to 10 **entries**. Each entry adds a signed amount to one ledger account.

- Positive is a debit, negative is a credit.
- The entries of a transaction sum to zero. **[DB]**
- Asset and expense balances are the sum of entries. Liability, income and equity balances are the negated sum.

The user sees "accounts" and "categories". Both are ledger accounts. Four system accounts are hidden: Opening Balance Equity, Balance Adjustments, Loans Receivable (asset), Loans Payable (liability).

## 2. Money

- Integer minor units. ৳1,234.50 is `123450`.
- Parse text directly to an integer. Accept Latin or Bangla digits, optional separators and at most two decimals. Never call `parseFloat` or multiply by 100.
- Amounts entered by users are greater than zero. The limit per entry is 10^13 minor units, which keeps sums far below JavaScript's safe integer range. **[DB]**
- Format with South Asian grouping for BDT: ৳12,34,567.50.
- Percentages (budget use, chart shares) are for display only and never feed back into a posting.
- Each currency defines its number of decimals. A transaction uses one currency. **[DB]** Exchange between currencies is outside v1.

## 3. Posting rules

A and B are user accounts. Amount is x, fee is f.

| Event | Debit (+) | Credit (−) |
|---|---|---|
| Opening balance, asset | A | Opening Balance Equity |
| Opening balance owed on a credit card | Opening Balance Equity | Card |
| Income | A | Income category |
| Expense | Expense category | A |
| Expense on a credit card | Expense category | Card (liability grows) |
| Transfer A → B | B: x | A: x |
| Transfer with fee | B: x, Transfer Fees: f | A: x + f |
| Credit card bill payment | Card | A (it is a transfer) |
| Loan provided | Loans Receivable [loan] | A |
| Collection of a loan provided | A | Loans Receivable [loan] |
| Loan received | A | Loans Payable [loan] |
| Repayment of a loan received | Loans Payable [loan] | A |
| Existing loan provided, entered at setup | Loans Receivable [loan] | Opening Balance Equity |
| Existing loan received, entered at setup | Opening Balance Equity | Loans Payable [loan] |
| Write off a loan provided | Loan Write-off (expense) | Loans Receivable [loan] |
| Loan received is forgiven | Loans Payable [loan] | Loan Forgiven (income) |
| Balance correction upward | A | Balance Adjustments |
| Balance correction downward | Balance Adjustments | A |
| Journal voucher | Chosen by the user | Chosen by the user |
| Reversal of T | Every entry of T with the opposite sign **[DB]** | |

There is one posting function, `postTransaction()`. Features build lines through the functions in this table and never write entries themselves.

## 4. Validation before posting

1. Amount is greater than zero and within the limit.
2. Date is a real calendar date and not after today on this device. Data arriving through sync is exempt.
3. Accounts and categories exist, are not archived, and the category matches the transaction type.
4. Transfer accounts differ.
5. Balance rule for each asset account that is credited, using its current balance:

| `overdraft_policy` | Behavior | Default for |
|---|---|---|
| `block` | Refuse | Cash, bKash, Nagad, Rocket, mobile wallet |
| `warn` | Ask to confirm | Bank, other |
| `allow` | No check | |

A credit card uses `credit_limit_minor`: refuse beyond the limit if one is set, otherwise allow.

6. When an edit replaces a transaction, the check uses the balance with the original already reversed.
7. Only a change that makes a balance worse is questioned, so repairing an account that is already negative always works.
8. Deleting a transaction or changing an opening balance asks for confirmation where the policy would refuse, because the correction states what really happened. A balance correction is never questioned.
9. Journal vouchers may use user accounts and categories, not system accounts. This keeps loan balances tied to loans.

## 5. Corrections

| User action | What is written |
|---|---|
| Edit amount, date, account or category | `rev_<id>` and a replacement with `replaces_id = <id>`, in one SQL transaction |
| Delete | `rev_<id>` only |
| Edit note, reference or receipts | Direct update, no new entries |
| Edit opening balance | Same as an edit |
| Undo a delete | A new transaction with the same details |

- A transaction is reversed at most once, and a reversal is never reversed. **[DB]**
- The reversal uses the original's `txn_date`, so the pair cancels within the same period. `created_at` records when the correction happened.
- Normal history shows live transactions: not a reversal and not reversed. The details screen shows the correction chain, and a filter shows everything.
- The replacement of a voucher keeps its voucher number.

**Voucher status** is derived: Posted, Reversed, or Corrected when a replacement exists.

**Voucher number:** `JV-<YYMM>-<device code>-<sequence>`, for example `JV-2612-7K3Q-0007`. The device code avoids clashes between offline devices. It is a label; the UUID is the identity.

## 6. Loans

- **Principal** is the live disbursement amount. **Outstanding** is the ledger sum for that `loan_id`. Neither is stored.
- A repayment is greater than zero and at most the outstanding amount.
- Changing the principal is an edit of the disbursement. The new principal cannot be below what is already repaid.
- Reversing the disbursement cancels the loan and is refused while live repayments exist.
- A repayment cannot be dated before the loan.
- Lending more to the same person is a new loan.
- "Mark as settled" with money outstanding asks for a write-off (provided) or forgiveness (received).

Status, first match wins:

| Order | Condition | Status |
|---|---|---|
| 1 | Outstanding < 0 | Overpaid (needs review; only possible through sync) |
| 2 | Principal is 0 | Cancelled (hidden by default) |
| 3 | Outstanding = 0 | Paid |
| 4 | Due date before today | Overdue |
| 5 | Outstanding < principal | Partially Paid |
| 6 | Otherwise | Active |

An overdue loan with repayments shows the Overdue badge with the repaid amount beside it. A loan due today is not overdue.

## 7. Reported figures

| Figure | Definition |
|---|---|
| Total available balance | Sum of asset accounts with `include_in_total = 1`. Credit cards and loans are not included. |
| Income, expense | Sum over income or expense accounts, by `txn_date` |
| Savings | Income − expense |
| Net cash flow | Change in the total available balance over the period. Differs from savings by loans, corrections, opening balances, and movements with cards and excluded accounts. |
| Total loan received / provided | Sum of principal of all non-cancelled loans |
| Outstanding receivable / payable | Balance of the two loan system accounts |
| Net worth | Assets + receivable − liabilities − payable |
| Budget used | Expense in the category for the month ÷ limit |

Balance adjustments go to equity, so fixing a miscounted wallet does not distort spending reports. They appear as their own line in net cash flow. The cash flow report groups the change of the available balance by transaction type, so its lines always add up to the whole change.

Budgets count the expense of a calendar month, net of corrections. An alert is raised at exactly 80% and 100%, compared in whole numbers.

## 8. Concurrency

- All local writes pass through one serialized writer, so a balance check and the posting that relies on it cannot be interleaved.
- The outbox row is written in the same SQL transaction as the entries. Either both exist or neither does.
- Submit buttons are disabled while saving, and the operation ID is created when the form opens. A double tap produces one transaction.
- Conflicts between devices are covered in [OFFLINE_SYNC.md](OFFLINE_SYNC.md).

## 9. Invariants to test

For any random sequence of operations, on one device or several:

1. All entries sum to zero, and so does each transaction.
2. Total assets − liabilities = equity + income − expense.
3. Balances over all entries equal balances over live transactions.
4. Transfers without a fee do not change the total of all accounts.
5. Loans change neither income nor expense, except for write-off and forgiveness.
6. Outstanding = principal − repayments − write-offs.
7. Edit followed by an edit back gives the original balances.
8. Replaying any operation changes nothing.
