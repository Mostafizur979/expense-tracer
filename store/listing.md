# Store listing

Texts and answers for Google Play and, later, the App Store. Artwork: `play-icon.png` (512), `feature-graphic.png` (1024 × 500), both made by `make-artwork.py`. **Phone screenshots are missing**: take at least four on a real phone from a build with invented data.

## Texts

**Name (30):** Expense Tracker

**Short description (80):** Track accounts, spending, budgets and loans. Works fully without internet.

**Full description**

Know where your money goes, and who owes whom.

• All your accounts in one place: cash, mobile wallets, bank accounts and credit cards
• Income, expenses and transfers in a few taps, with fees and receipts
• Loans you give and take, with partial payments and reminders before the due date
• Monthly budgets for a category or for everything, with a warning at 80%
• Reports by day, week, month and year, by category and by account
• Works without internet. Changes sync to your other devices later
• English and Bangla, light and dark, larger text
• Export everything at any time. Delete your account in the app

Your records are encrypted on your phone. No advertising and no tracking.

The app does not connect to your bank or mobile wallet and does not move money. It is a private notebook, not a financial service, and is not affiliated with any bank or wallet provider.

**Category:** Finance

## Google Play data safety

Check against the app again before every submission.

| Question | Answer |
|---|---|
| Collects data | Yes |
| Shares data with third parties | No. Firebase is a service provider |
| Encrypted in transit | Yes |
| Users can request deletion | Yes, in the app and on the deletion page |
| Name, email, user IDs | Collected, required, for app functionality and account management |
| Phone number, address | Collected, optional, for app functionality |
| Other financial info (transactions the user types) | Collected, required, for app functionality |
| Photos (receipts, profile) | Collected, optional, for app functionality |
| Other people's contact details (loans) | Collected, for app functionality. Declare as other personal info |
| Analytics, advertising, location, crash logs | Not collected |

**Financial features declaration:** none of the listed features apply: no loans offered, no payments, no trading. Say clearly that the app only *records* personal loans.

**App access:** give reviewers a test account in the production project.

## App Store

Only if iOS is part of the release (Q-07). Export compliance: the app uses standard encryption (SQLCipher with AES-256 for local storage, HTTPS). Answer Apple's questions yourself, then set `ITSAppUsesNonExemptEncryption` in `app.json`.
