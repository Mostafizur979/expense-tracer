# Journeys on a real device

Each file is one journey from docs/TESTING_STRATEGY.md. They need [Maestro](https://maestro.mobile.dev) and a phone or emulator with a **development build**, because they start with "Continue without an account".

```
maestro test -e APP_ID=com.example.expensetracker.dev .maestro
```

They were written against the texts in `src/i18n/en.ts` and **have not been run yet** (docs/TEST_REPORT.md). A release build has no "Continue without an account". Replace `start.yaml` with a login to a test account there.
