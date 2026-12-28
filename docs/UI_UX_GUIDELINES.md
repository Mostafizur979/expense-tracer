# UI and UX Guidelines

Tokens and components are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## 1. What we take from bKash, and what we do not

**Take:** a balance you tap to reveal, a grid of large labelled actions, short forms with one decision at a time, and a clear success screen.
**Do not take:** its name, logo, exact brand pink, icons or illustrations. The overall feeling is close on purpose (D-21). Account types named bKash, Nagad and Rocket use neutral icons with the text name.

## 2. Navigation

Bottom tabs: Home, Transactions, Loans, Reports, Settings. Entry forms open as modals above the tabs, so closing one returns to where the user was. Accounts, categories, contacts and budgets are reached from Home and Settings.

## 3. Home

Top to bottom:

1. Name, photo, sync indicator with the number of open questions; notification bell with the number of new reminders
2. Balance pill in the colored header: "Tap to see balance", hidden again at each start
3. Quick actions, 4 × 2: Add Income, Add Expense, Transfer, Journal Voucher, Receive Loan, Provide Loan, Accounts, Contacts
4. Accounts, as a horizontal row of cards
5. This month: income, expense, savings
6. The last six months as a chart
7. The three fullest budgets
8. Loans: to receive, to pay, next due
9. Recent transactions, five rows and "See all"

Hiding the balance hides every amount on Home, including charts.

## 4. Entry form

One screen in this order: amount (focused, large), category grid, account, date (today), note, receipt. The last used account and category are preselected. The save button states the result: "Add expense ৳250.00". After saving, the form closes and a short message confirms it.

The form keeps its content if the app goes to the background. Leaving a transaction, voucher or loan form with changes asks first.

## 5. Language

- Plain words: "Money in", "You will receive", "You will pay". Debit and credit appear only in vouchers.
- Delete confirmation: "Delete this expense? ৳250.00 returns to Cash. The record stays in the correction history."
- Errors say what happened and what to do: "Cash has ৳120.00. Choose another account or lower the amount."

## 6. States

| State | Pattern |
|---|---|
| Loading | Skeleton in the final layout, only after 200 ms. Local reads are usually faster. |
| Empty | One sentence and the action that fills it |
| Empty after filtering | "No results", with Clear filters |
| Error | What failed, Retry |
| Offline | Quiet line under the header; nothing is disabled except first sign-in, password change and account deletion |
| Syncing | Small indicator; never blocks |
| Needs review | Badge leading to the review list |
| Success | Confirmation and light haptic |
| Validation | Under the field, after leaving it or on submit; focus moves to the first error |
| Confirmation | Only for deletes, write-offs, logout with unsynced changes, and account deletion |

## 7. Accessibility

- Contrast at least 4.5:1 for text, 3:1 for controls.
- Income and expense differ by sign and icon, not only by color.
- Targets are at least 48 × 48 dp.
- Amounts are read as words: "minus 250 taka". A hidden balance is read as "Balance hidden".
- Layouts survive 200% font size: rows wrap, and amounts are not cut off.
- Reduced motion turns off non-essential animation.
- Charts have a text summary and a table view.

## 8. Layout

Phones from 320 dp wide, portrait. On tablets the content is centered with a maximum width of 800 dp, the starter's existing limit. The keyboard never covers the focused field or the save button.
