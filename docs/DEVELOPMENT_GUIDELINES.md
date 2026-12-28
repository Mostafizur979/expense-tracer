# Development Guidelines

`AGENTS.md` holds the Expo rules and `CLAUDE.md` the short list of hard rules. This file covers how we write code here.

## Code

- TypeScript strict. No `any`; use `unknown` and validate. No non-null `!` outside tests.
- Money uses the branded type `Minor`, dates the branded type `LocalDate`. Plain numbers and strings do not pass for them.
- File names are kebab-case, as in the starter. Components are PascalCase, hooks `use-*.ts`, tests `*.test.ts` beside the source.
- Named exports, except route files, where Expo Router needs a default export.
- Route files stay thin: read parameters, render a feature screen.
- User-visible text comes from `src/i18n`. Colors, spacing and font sizes come from the theme.
- Comments explain why, not what.
- Add an abstraction at the second real use, not before.

## Database

- SQL only in `src/database`. Always bound parameters.
- A write command changes rows and inserts its outbox entry in one transaction, through `db.write()`.
- A released migration is never edited. Add a new one, with a test that upgrades from the previous version.

## Dependencies

Install with `npx @expo/agent-cli install <package>`. Before adding one, check whether Expo or the platform already does it. New runtime dependencies are recorded in DECISIONS.md with the reason.

## Git

- Branch per sprint task: `s03/ledger-engine`. The main branch stays releasable.
- Commit messages: `feat(ledger): post transfers with a fee`. Types: feat, fix, docs, test, refactor, chore.
- One concern per pull request. Mention the task ID.

## Definition of done

1. Acceptance criteria in the sprint file are met.
2. Tests are written, and `npm test` passes.
3. `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint` are clean.
4. The screen handles its loading, empty, error and offline states, in light and dark, at 200% font size.
5. It works in airplane mode.
6. `npx @expo/agent-cli smoke --android` passes, and the screenshot was looked at.
7. The affected documents, the task tracker and the changelog are updated.

## Keeping documents true

Each fact has one home. Link to it instead of repeating it.

| Change | Update |
|---|---|
| Posting or balance rule | FINANCIAL_ENGINE, only with the owner's approval |
| Table, column, Firestore field | DATABASE_DESIGN |
| Sync behavior | OFFLINE_SYNC |
| Rules or secrets | SECURITY |
| Choice between alternatives | DECISIONS |
| Task status | TASK_TRACKER and the sprint file |
| Anything a user would notice | CHANGELOG |
