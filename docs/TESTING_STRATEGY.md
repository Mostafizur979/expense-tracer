# Testing Strategy

Effort follows risk: the ledger and sync are tested exhaustively, screens for behavior.

| Level | Covers | Tool | When |
|---|---|---|---|
| Unit | Money, dates, posting lines, loan status, planner, report math | Jest | Every change |
| Database | Migrations, triggers, repositories, on real SQLite | Jest + `node:sqlite` | Every change |
| Property | Ledger invariants over random operation sequences | `fast-check` | Every change, longer run in Sprint 11 |
| Sync simulation | Several devices, failures at every step | Jest + `node:sqlite` + in-memory server | Every sync change |
| Rules | Firestore and Storage access | Emulator + `@firebase/rules-unit-testing` | Every rules change, before deploy |
| Component | Forms, states, accessibility labels | `jest-expo` + React Native Testing Library | With each feature |
| End to end | Main journeys on a device | Maestro | Sprint 11, then before release |
| Smoke | App bundles, starts, no errors | `npx @expo/agent-cli smoke --android` | End of each sprint |

`node:sqlite` works in Jest (settled in Sprint 1). Tests are two Jest projects: `logic` runs in plain Node, `ui` uses `jest-expo`. Animations are replaced by `jest.setup.ui.js`. Emulator tests are separate: `npm run test:auth` needs nothing extra, `npm run test:rules` needs a JDK.

SQLite in Node and SQLite with SQLCipher on the phone are different builds. A short self-test in the development build runs the migrations and the integrity check on the device.

## Critical cases

1. **Money:** decimals, separators, Bangla digits, limits, rejected input, formatting and parsing back.
2. **Ledger:** the invariants in FINANCIAL_ENGINE section 9.
3. **Corrections:** edit twice, edit then delete, edit an opening balance below what is spent, edit a loan with repayments.
4. **Loans:** partial, full, excessive repayment; due today; write-off; existing loans at setup.
5. **Sync:** failure before and after commit, duplicate delivery, both devices edit, edit against delete, chained offline edits, restart during push and pull, interrupted restore, newer schema version.
6. **Rules:** other user, signed out, unbalanced lines, changed amount, reused reversal, skipped sequence number.
7. **Migrations:** each released version upgrades with data intact.

## Journeys for end-to-end tests

- Register, add an opening balance, add income and an expense, check the total
- Airplane mode: add, edit and transfer, restart, reconnect, verify on a second device
- Create a loan, repay part, repay the rest, see Paid
- Post a voucher, reverse it
- Switch theme, font and language, restart

## Coverage

`domain` and `services/synchronization`: 95% of branches. No percentage target for UI code. Each fixed bug gets a test that failed before the fix.

## Speed

`npm test` should stay under a minute, by running files in parallel and limiting property runs to a few hundred cases. The long property run is a separate script.
