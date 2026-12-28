# Test Report

State of 2026-12-28, for Sprint 11. "Desktop" is the Windows development machine. **Nothing has run on a phone yet.**

## 1. Passed

| Check | Result |
|---|---|
| Unit, database and sync tests (`logic`) | 194 passed (the speed test runs only on request) |
| Component and screen tests (`ui`) | 72 passed |
| Sign-in and account deletion against the Firebase Auth emulator | 5 passed |
| Random sync histories: three devices, failing requests, lost replies | 1,200 histories, all ended with identical books |
| Account deletion interrupted after every single request | Always noticed, always finished, nothing left |
| Every main screen opened in English and Bangla at 130% text, with a name on everything that can be tapped | 23 screens × 2 |
| Text contrast in 7 colors × 2 modes | 4.5:1 or better |
| Android bundle export, type check, lint | Clean |
| Walk through the browser preview at phone size | Budget with its 80% alert, loan with its reminder, reports with drill-down, CSV content, Bangla, light and dark, leaving a form |

## 2. Speed with 50,000 transactions (desktop)

| Query | Time |
|---|---|
| Accounts with balances | 9 ms |
| History, first page | 1 ms |
| Month report, each part | 1 ms |
| Year report, each part | 12 to 18 ms |
| Home chart of six months | 6 ms |
| Post one expense | 7 ms |
| Export everything as CSV | 0.6 s |

A phone is several times slower. The targets NFR-2 and NFR-4 can only be judged there.

## 3. Found and fixed in Sprint 11

| Problem | Fix |
|---|---|
| Month reports read every record of a category, about 60 ms | Fixed join order, 1 ms |
| A device that had only sent records, never received any, could bring back remains of a deleted account | It now stops once the account's records are gone |
| Disabled buttons looked enabled, in the whole app | The press animation keeps the faded look |
| Rows without an action were announced as disabled buttons | They are plain content now |
| Leaving a changed form looped forever (new code, never released) | Uses the router's documented way |

## 4. Not checked

| Check | Needs |
|---|---|
| Firestore and Storage rules, including new ones for budgets, settings and deletion | JDK 21, then `npm run test:rules` |
| Sync, images and account deletion with a real project | Firebase project, Blaze for images |
| Encryption, camera, receipt files, login persistence, background sync | Development build on a phone |
| Reminders with the app closed, after a restart, permission refused | A phone, over several days |
| Smooth animations, start time, scrolling | A mid-range Android phone |
| TalkBack, 200% system text size | A phone |
| Journeys in `.maestro/` | Maestro and a phone. Written, **never run**; expect small corrections |
| CSV in Excel | Open one file |
| Bangla wording | A native reader |

No critical or high defect is known. That is a statement about what was checked, so the list above has to be done before a release.
