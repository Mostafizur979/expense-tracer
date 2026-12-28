# Requirements

**Status key:** `C` confirmed in the brief · `A` assumption or gap filled by this plan, needs your approval · `O` optional, not in v1.

## 1. Existing project

Inspected 2026-12-28. The repository is the unmodified Expo starter template.

| Item | Found |
|---|---|
| Stack | Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 (strict), Expo Router with typed routes, React Compiler on |
| Structure | `src/app` (two demo screens), `src/components`, `src/constants/theme.ts`, `src/hooks` |
| Missing | Firebase, database, tests, ESLint config, app identifiers (`android.package`, `ios.bundleIdentifier`), EAS config |
| Existing functionality to preserve | None beyond the template. Theme hook, `@/` alias and kebab-case file names are kept. |
| Machine | Windows 11, Node 24. No JDK or Android SDK was found, and iOS cannot be built locally on Windows. |

## 2. Functional requirements

| ID | Requirement | Status | Sprint |
|---|---|---|---|
| **AUTH** | | | |
| AUTH-1 | Register, log in, log out, forgot/reset password, email verification | C | 2 |
| AUTH-2 | Session persists across restarts, including offline | C | 2 |
| AUTH-3 | Protected routes and auth-based navigation | C | 2 |
| AUTH-4 | Mapped, readable auth errors | C | 2 |
| AUTH-5 | First sign-in on a device needs internet; everything after works offline | A | 2 |
| AUTH-6 | In-app account and data deletion, plus a web link for requests (Google Play policy) | A | 10, 12 |
| AUTH-7 | Logout with unsynced changes warns and offers to sync first | A | 7 |
| AUTH-8 | Google Sign-In | O | after v1 |
| AUTH-9 | App lock with biometrics or device PIN | O | after v1 |
| **PROF** | | | |
| PROF-1 | Name, email, phone, photo, edit profile, change password | C | 2 |
| PROF-2 | Preferred currency (BDT default) and date format | C | 2, 10 |
| PROF-3 | Base currency is locked once a transaction exists | A | 10 |
| **DASH** | | | |
| DASH-1 | Greeting, total balance with hide/reveal, income, expense, loan totals, outstanding, recent transactions, monthly summary, charts, loan reminders | C | 9 (balance and recent list in 4) |
| DASH-2 | Six quick actions: income, expense, transfer, receive loan, provide loan, journal voucher | C | 4–6 |
| **CAT** | | | |
| CAT-1 | Income and expense categories: add, edit, archive, icon, color, seeded defaults | C | 3 |
| CAT-2 | A category in use cannot be deleted, only archived | C | 3 |
| **ACC** | | | |
| ACC-1 | Accounts: eight types, opening balance, icon, color, status, details, history | C | 3 |
| ACC-2 | Archive account; requires a zero balance | C + A | 3 |
| ACC-3 | Transfers between accounts, never counted as income or expense | C | 4 |
| ACC-4 | Optional transfer fee (cash-out and send-money charges), posted as an expense | A | 4 |
| ACC-5 | Balance correction when the real balance differs from the app | A | 5 |
| ACC-6 | Per-account choice to include it in the total | C ("eligible") | 3 |
| **TXN** | | | |
| TXN-1 | Income and expense: amount, category, account, date, note, receipt, timestamps | C | 4 |
| TXN-2 | View, edit, delete/reverse, search, filter | C | 4 |
| TXN-3 | Insufficient-balance handling per account type | C | 4 |
| TXN-4 | Central history with date, category, account and type filters, and incremental loading | C | 4 |
| TXN-5 | CSV export | C | 9 |
| TXN-6 | Future-dated transactions are refused | A | 4 |
| TXN-7 | Soft warning on a likely duplicate (same amount, account, category and date within two minutes) | A | 4 |
| TXN-8 | Recurring and scheduled transactions, split transactions, tags | O | after v1 |
| **JV** | | | |
| JV-1 | Voucher number, date, debit, credit, amount, description, reference, attachment, status, timestamp | C | 5 |
| JV-2 | Balanced multi-line vouchers, up to 10 lines | C + A | 5 |
| **LOAN** | | | |
| LOAN-1 | Loans received and provided, with all listed fields | C | 6 |
| LOAN-2 | Partial and full repayment, history, outstanding, overdue, upcoming, settle | C | 6 |
| LOAN-3 | Status: Active, Partially Paid, Paid, Overdue | C | 6 |
| LOAN-4 | Loans that existed before the app was installed can be entered without moving cash | A | 6 |
| LOAN-5 | Settling with money still outstanding records a write-off or forgiveness | A | 6 |
| LOAN-6 | Interest and installment schedules | O | after v1 |
| **CON** | | | |
| CON-1 | Loan contacts with all listed fields; one contact can lend and borrow | C | 6 |
| CON-2 | Per-contact loans, outstanding balance and history | C | 6 |
| CON-3 | Import from the phone's address book | O | after v1 |
| **NOTI** | | | |
| NOTI-1 | Due today, upcoming and overdue reminders for repayments and collections | C | 8 |
| NOTI-2 | Reminder time, advance days, on/off, history, read/unread, no duplicates, local timezone, works when closed | C | 8 |
| NOTI-3 | Firebase Cloud Messaging | C in stack; **proposed deferral**, see D-12 | after v1 |
| **REP** | | | |
| REP-1 | Daily, weekly, monthly, yearly; by category; by account; receivable and payable; income vs expense; savings and net cash flow | C | 9 |
| REP-2 | Configurable first day of week | A | 9 |
| **BUD** | | | |
| BUD-1 | Overall and category budgets, utilization, remaining, alerts, history | C (planned feature) | 9 |
| **SET** | | | |
| SET-1 | Theme color, font family, font size, light/dark/system | C | 1, 10 |
| SET-2 | Currency, date format, language, notifications, default account | C | 10 |
| SET-3 | English and Bangla text and digits | A (languages not named in the brief) | 1 keys, 10 Bangla |
| SET-4 | Manual sync, last sync time, sync status, export, logout, backup strategy | C | 7, 10 |
| **SYNC** | | | |
| SYNC-1 | All financial operations work offline and are instant | C | 1–6 |
| SYNC-2 | Queue, retry, backoff, conflict resolution, idempotency, multi-device, restart safety, image queue | C | 7 |

## 3. Non-functional requirements

| ID | Requirement | Target |
|---|---|---|
| NFR-1 | Financial accuracy | Ledger sums to zero after any sequence of operations, on any device |
| NFR-2 | Local write feedback | Under 100 ms from tap to updated UI on a mid-range Android phone |
| NFR-3 | Scale | Smooth with 50,000 transactions |
| NFR-4 | Cold start | Under 2.5 s to the dashboard on a mid-range Android phone |
| NFR-5 | Accessibility | WCAG 2.1 AA contrast, 48 dp targets, screen reader labels, 200% font scale |
| NFR-6 | Security | See [SECURITY.md](SECURITY.md) |
| NFR-7 | Platforms | Android first, iOS from the same code, web out of scope (D-17) |

## 4. Edge cases and their handling

| Case | Handling |
|---|---|
| Two devices edit or delete the same transaction offline | First to reach the server wins; the other version is offered back to the user (OFFLINE_SYNC section 5) |
| Network drops after the server commits but before the reply | Operation receipt makes the retry a no-op |
| Two devices each record the full loan repayment | Both are facts and both are kept; the loan is flagged "Overpaid" for review |
| Synced data makes an account negative | Accepted and flagged. The insufficient-balance rule applies only at entry time. |
| Category deleted on one device, used on another | Restored as archived |
| Editing a January transaction in March | January's report changes, because the reversal carries the original date |
| User changes timezone | Dates are stored as calendar dates and do not shift. Reminders are rescheduled. |
| Device clock is wrong | Sync order uses a server sequence, not clocks |
| Repayment larger than outstanding | Refused at entry |
| Deleting a loan that has repayments | Refused until the repayments are reversed |
| Bangla digits typed in the amount field | Normalized before parsing |
| Photo file is missing or corrupt | Metadata stays, a placeholder is shown, the transaction is unaffected |
| Encryption key lost (for example, a restored phone backup) | Local database is discarded and restored from Firestore; unsynced changes are lost, and the user is told |
| Old app version meets newer data | Pull stops with "Update the app"; local use continues |
| Phone storage full | Write fails atomically, and the user sees an error with nothing half-saved |

## 5. Contradictions and concerns in the brief

1. **Edit vs auditable history.** "Edit" and "delete" are offered in the UI but recorded as reversal plus replacement (D-06).
2. **Sprint order.** The ledger was planned for Sprint 5, after the transactions that depend on it. It moves to Sprint 3 (D-18).
3. **`src/app/navigation`.** Expo Router treats every file in `src/app` as a screen. Providers and configuration move out (SYSTEM_ARCHITECTURE section 3).
4. **Cloud Storage.** Firebase requires the pay-as-you-go Blaze plan for it, even inside the free allowance (Q-01).
5. **Cloud Messaging.** It needs a server to schedule loan reminders and cannot be scheduled offline (D-12).
6. **University Google account as Firebase owner.** Access could end when the account does (Q-10).

## 6. Architectural risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Sync defects corrupt balances | Medium | Critical | Immutable facts, database-enforced balance, property tests, early round-trip spike in Sprint 3 |
| Android phone makers kill scheduled alarms | High | Medium | In-app inbox is computed from data, not from delivery; reminders replanned on every open |
| Firebase JS SDK auth persistence breaks on an SDK upgrade | Medium | High | Reported type/export problems in past versions; verify in Sprint 1, behind one adapter file |
| iOS found broken late | Medium | High | Build iOS in Sprint 1 if an Apple account exists, otherwise state iOS as unverified |
| Security rules untested because the emulator needs a JDK | High now | High | Install JDK 21 in Sprint 1; no rules deploy without emulator tests |
| Firestore free quota exceeded | Low | Medium | Cost model in OFFLINE_SYNC section 8 |
| Scope: 13 sprints before release | Medium | Medium | Each sprint ends in a usable app; Sprint 6 is a possible private-use cut |
