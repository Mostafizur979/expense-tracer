# Changelog

Newest first. One entry per user-visible or architectural change.

## Unreleased

### Fixed
- 2026-12-29: The Firestore rule tests ran for the first time: 9 of 9 pass after correcting one test. The rules did not change.
- 2026-12-29: Icons sit in the center of their box on every screen, independent of the phone's font size.
- 2026-12-28: Disabled buttons looked enabled. Rows without an action were announced as disabled buttons by screen readers.

### Changed
- 2027-01-02: New look after the bKash app: flat header, full-width tabs with line icons, small corners with thin borders, and Home with a round content sheet, "Show more" shortcuts and tinted account tiles. Settings moved from a tab into a menu that slides in from the right. Search opens in the header, lists open from their field, sheets can be dragged closed, and messages grow from the top of the screen. Deleting a money record or all data shows its facts and a button to hold.
- 2026-12-29: One filled icon set on all platforms. Clearer icons for income, expense, transfer, budgets, due dates, repayments and going to the previous month.
- 2026-12-28: New look: vivid magenta by default, sliding balance pill, four icons per row, one button standard, and animations for presses, pages, sheets and dialogs.

### Added
- 2026-12-29: A page about the author, opened from Settings and the login screen.
- 2026-12-29: The Firestore rules are online in the owner's project (region `africa-south1`), and records sync to it.
- 2026-12-29: Any color as the theme color, with a picker, a color code and a preview in light and dark.
- 2026-12-28: First installable test APK (1.0.0, version code 1), built with `npx eas-cli@latest build -p android -e preview`. `.easignore` replaces `.gitignore` for the upload so that `.env` reaches the build.
- 2026-12-28: Sprint 12 preparation: own app icon, splash image and store graphic; drafts of the privacy policy, deletion page and store listing; release guide.
- 2026-12-28: Sprint 11: test report, journeys for a real device, a test that opens every screen in both languages, faster period reports.
- 2026-12-28: Sprint 10: Bangla, settings pages, default account, currency choice before the first record, full export as JSON, account deletion, a question before leaving a form with changes.
- 2026-12-28: Sprint 9: reports by day, week, month and year with comparison and drill-down, charts with a table view, budgets with alerts, CSV export.
- 2026-12-28: Sprint 8: loan reminders with a list in the app, choices for time and days, and private text on the lock screen.
- 2026-12-28: Sprint 7: automatic sync between devices with conflict handling, sync status and review, first download on a new device, receipt transfer, logout with removal of records, rebuild from the online copy.
- 2026-12-28: Sprint 6: loans in both directions, contacts, partial and full repayments, settling without payment, loan search and filters.
- 2026-12-28: Sprint 5: journal vouchers with several lines, numbers and reversal; balance correction; account ledger with running balance.
- 2026-12-28: Sprint 4: income, expenses, transfers with fees, receipts, searchable history with filters, correction history, live Home.
- 2026-12-28: Sprint 3: double-entry ledger, accounts, categories, record check; proof that one record syncs exactly once.
- 2026-12-28: Sprint 2: registration, login, password reset, email confirmation, profile, password change, offline start, separate records per user.
- 2026-12-28: App foundation: theme with seven colors, light and dark mode, four fonts and four text sizes; five tabs; Home shell with a bKash-like header and quick actions; encrypted database client with migrations; Firebase initialization; tests and lint.
- 2026-12-28: Phase 1 approved.
- 2026-12-28: Phase 1 planning documents, `CLAUDE.md`, sprint plan and task tracker. The local schema was executed against SQLite with 38 integrity checks passing. No application code changed.

### Removed
- 2026-12-28: Expo starter screens, components and images.
