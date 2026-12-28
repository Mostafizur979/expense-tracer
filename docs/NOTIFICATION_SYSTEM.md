# Notification System

## 1. Local notifications or Cloud Messaging

| | Local scheduled (chosen) | FCM with a server scheduler |
|---|---|---|
| Works offline | Yes | No |
| App closed | Yes | Yes, when online |
| Server and cost | None | Cloud Functions, which need Blaze |
| Several devices | Each device notifies | Can be coordinated |
| Loan settled on another device | Stale until this device syncs | Always current |
| Data shared with the server | None extra | Loan dates processed by our function |
| Android battery restrictions | Can delay | Affected less |

Local fits, because the due date is already on the phone (D-12). FCM stays a later option for account-security messages or coordinated reminders. The reminder planner below would not change.

## 2. Reminder rules

For each loan that is Active, Partially Paid or Overdue. "Repayment" is used for loans received and "collection" for loans provided.

| Kind | Day | Default |
|---|---|---|
| `upcoming` | N days before the due date; several values allowed | 3 days and 1 day |
| `due_today` | Due date | On |
| `overdue` | 1, 3 and 7 days after, then weekly up to day 28 | On |

They fire at the configured local time, 09:00 by default. A loan created on its due date after that time gets its reminder in the in-app list immediately.

Budget alerts (80% and 100%) appear as a message in the app when an expense is saved that crosses the step. The user is in the app at that moment, so no system notification is sent.

## 3. Planning

`planReminders(loans, rules)` in `src/domain/reminders.ts` is a pure function that returns every reminder the open loans should have. `reconcileReminders` stores the difference in SQLite, and `scheduleAlerts` compares the next 50 with what the system has scheduled and changes only the difference.

- It runs on app start, return to foreground, any loan change, completed sync, preference change, and timezone change.
- **No duplicates:** the ID `rem_<loanId>_<kind>_<date>` is also the system notification identifier, so scheduling twice replaces instead of adding.
- **Limit:** iOS keeps only 64 pending local notifications per app. The nearest 50 are scheduled, and the rest follow on later runs.
- **A loan from another device** or a loan recorded late gets only its latest missed reminder, so a new phone does not start with a long list.
- Paid, cancelled or changed loans have their pending reminders cancelled in the same pass.

## 4. History

The operating system does not tell a closed app that a notification was shown. So the in-app list is not a delivery log: a reminder becomes `delivered` when its time has passed and the loan was still open. The list is therefore complete even if the phone suppressed the alert. Tapping a notification opens the loan and marks it read. History and read status are kept per device and removed after 180 days.

## 5. Platform limits

| Limit | Effect | Handling |
|---|---|---|
| Android 13+ asks for permission | Nothing is shown if refused | Ask after the first loan is created, with an explanation; show the current state in Settings |
| Android 12+ exact alarms are restricted, and denied by default on 14+ | Delivery may be minutes late or more | Accept approximate time. We do not request the exact alarm permission; day-level reminders do not need it. |
| Android phone makers stop background apps | Alerts may be late or missing | Settings help text for battery optimization, and the in-app list |
| Force stop on Android | Alarms are removed until the app opens | Replanned at start |
| Restart | Android alarms are lost | `expo-notifications` restores them after boot |
| iOS permission is asked once | A refusal is permanent until changed in system settings | Explain first, then link to settings |
| App not opened for months | Only the scheduled 50 fire | Accepted |
| Expo Go | Local notifications work | Final tests use a development build |

Delivery is best effort. The app must not promise otherwise.

## 6. Privacy

The default text is "A loan repayment is due today". Showing the name and amount on the lock screen is a setting, off by default. Android channel: `loan-reminders`.

## 7. Tests

- Unit: planner results for each status and direction, month ends, leap day, timezone and daylight-saving changes, more than 50 reminders, repeated runs.
- Device: app closed, after restart, permission refused and granted, time change, tap to open.
