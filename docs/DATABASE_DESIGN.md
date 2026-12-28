# Database Design

Two stores hold the same facts. SQLite on the device is what the app reads and writes. Firestore is the replica that moves facts between devices. Accounting rules are in [FINANCIAL_ENGINE.md](FINANCIAL_ENGINE.md), replication in [OFFLINE_SYNC.md](OFFLINE_SYNC.md).

## 1. Conventions

| Topic | Rule |
|---|---|
| Money | Integer minor units (paisa) in `*_minor` columns. Never REAL, never a float in TypeScript. |
| Calendar dates | `TEXT 'YYYY-MM-DD'`, the user's local date. No timezone conversion, ever. |
| Instants | `INTEGER` epoch milliseconds UTC. Used for audit and display, never for sync ordering. |
| Identifiers | Client-generated UUID, except the deterministic IDs in section 5. |
| Booleans | `INTEGER` 0/1 |
| User isolation | One encrypted database file per user, so local tables have no `user_id`. In Firestore every document is under `users/{uid}/`. |
| Naming | `snake_case` in SQLite, `camelCase` in Firestore and TypeScript. Repositories do the mapping. |
| Local-only columns | `sync_state`, `sealed`, `local_path`, `upload_*` are never sent to Firestore. |
| `rev` | Integer version of a mutable document, incremented by each accepted server write. |

## 2. Entity map

| Requested entity | Where it lives | Why |
|---|---|---|
| Users | `user_profile`, `users/{uid}/profile/main` | Credentials stay in Firebase Auth |
| Accounts, Categories | `ledger_accounts` (`kind` = `account` / `category`) | Both are ledger accounts, so every entry has one foreign key (D-07) |
| Transactions | `transactions` | One header per financial event |
| Journal Vouchers | `transactions` with `type='journal'` | A voucher is a transaction with a voucher number |
| Journal Entries | `entries`; embedded `lines[]` in Firestore | See D-09 |
| Loans | `loans` | Terms only. Principal and outstanding come from the ledger. |
| Loan Repayments | `transactions` with `type='loan_repayment'` | A separate table could disagree with the ledger |
| Contacts | `contacts` | |
| Budgets | `budgets` | |
| Notifications | `reminders` | Local to each device |
| Attachments | `attachments` + file + Cloud Storage | |
| User Settings | `settings` | |
| Synchronization Queue | `outbox` | Local only |
| Synchronization Metadata | `sync_kv`, `sync_conflicts`, `users/{uid}/meta/sync` | |

```mermaid
erDiagram
  ledger_accounts ||--o{ entries : "posted to"
  transactions ||--|{ entries : "has lines"
  transactions |o--o| transactions : "reverses / replaces"
  loans ||--o{ transactions : "disbursed / repaid by"
  loans |o--o{ entries : "dimension"
  contacts ||--o{ loans : "party to"
  ledger_accounts |o--o{ budgets : "limits category"
  loans ||--o{ reminders : "schedules"
```

## 3. Local schema (migration 1)

The SQL blocks in this section are the source for migration 1. They were executed against SQLite with the scenarios in section 7.

### 3.1 Ledger accounts: accounts, categories, system accounts

```sql
CREATE TABLE ledger_accounts (
  id                 TEXT PRIMARY KEY,
  kind               TEXT NOT NULL CHECK (kind IN ('account','category','system')),
  class              TEXT NOT NULL CHECK (class IN ('asset','liability','equity','income','expense')),
  name               TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  currency           TEXT NOT NULL CHECK (length(currency) = 3),
  icon               TEXT,
  color              TEXT,
  sort_order         INTEGER NOT NULL DEFAULT 0,
  account_type       TEXT CHECK (account_type IN
                       ('cash','bkash','nagad','rocket','bank','mobile_wallet','credit_card','other')),
  include_in_total   INTEGER NOT NULL DEFAULT 0 CHECK (include_in_total IN (0,1)),
  overdraft_policy   TEXT CHECK (overdraft_policy IN ('block','warn','allow')),
  credit_limit_minor INTEGER CHECK (credit_limit_minor > 0),
  is_default         INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0,1)),
  archived_at        INTEGER,
  deleted_at         INTEGER,
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL,
  rev                INTEGER NOT NULL DEFAULT 0,
  CHECK (
    (kind = 'account'  AND class IN ('asset','liability') AND account_type IS NOT NULL AND overdraft_policy IS NOT NULL) OR
    (kind = 'category' AND class IN ('income','expense')  AND account_type IS NULL AND include_in_total = 0) OR
    (kind = 'system'   AND account_type IS NULL AND include_in_total = 0)
  ),
  CHECK (account_type <> 'credit_card' OR class = 'liability')
) STRICT;

CREATE INDEX idx_ledger_accounts_kind ON ledger_accounts (kind, class, sort_order);

CREATE TRIGGER ledger_accounts_identity_immutable
BEFORE UPDATE OF kind, class, currency ON ledger_accounts
WHEN NEW.kind <> OLD.kind OR NEW.class <> OLD.class OR NEW.currency <> OLD.currency
BEGIN SELECT RAISE(ABORT, 'ledger account kind, class and currency are immutable'); END;
```

- **Deletion:** a tombstone (`deleted_at`), allowed only when no entry or budget refers to the row. Otherwise the user is offered archive.
- **Archive:** an account needs a zero balance first. A category can always be archived; it keeps its history and leaves the pickers.
- **Name:** duplicates within a kind raise a UI warning, not a constraint, because two offline devices can create the same name legitimately.

### 3.2 Contacts and loans

```sql
CREATE TABLE contacts (
  id          TEXT PRIMARY KEY,
  full_name   TEXT NOT NULL CHECK (length(trim(full_name)) BETWEEN 1 AND 100),
  phone       TEXT,
  email       TEXT,
  address     TEXT,
  notes       TEXT,
  archived_at INTEGER,
  deleted_at  INTEGER,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  rev         INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE INDEX idx_contacts_name ON contacts (full_name COLLATE NOCASE);

CREATE TABLE loans (
  id         TEXT PRIMARY KEY,
  direction  TEXT NOT NULL CHECK (direction IN ('received','provided')),
  contact_id TEXT NOT NULL REFERENCES contacts(id),
  due_date   TEXT NOT NULL CHECK (due_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  note       TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  rev        INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE INDEX idx_loans_contact ON loans (contact_id);
CREATE INDEX idx_loans_due ON loans (due_date);

CREATE TRIGGER loans_identity_immutable
BEFORE UPDATE OF direction, contact_id ON loans
WHEN NEW.direction <> OLD.direction OR NEW.contact_id <> OLD.contact_id
BEGIN SELECT RAISE(ABORT, 'loan direction and contact are immutable'); END;
```

- Phone is required by the form and nullable in storage, so an old or partial remote record still loads.
- Amount, loan date and receiving/source account belong to the disbursement transaction. Status is derived in `v_loans`, never stored.
- A loan is cancelled by reversing its disbursement. A contact with loans can be archived but not deleted.

### 3.3 Transactions and entries

```sql
CREATE TABLE transactions (
  id           TEXT PRIMARY KEY,
  type         TEXT NOT NULL CHECK (type IN
                 ('opening_balance','income','expense','transfer','journal',
                  'loan_disbursement','loan_repayment','loan_write_off','adjustment','reversal')),
  txn_date     TEXT NOT NULL CHECK (txn_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  currency     TEXT NOT NULL CHECK (length(currency) = 3),
  reverses_id  TEXT UNIQUE REFERENCES transactions(id),
  replaces_id  TEXT UNIQUE REFERENCES transactions(id),
  loan_id      TEXT REFERENCES loans(id),
  voucher_no   TEXT,
  reference_no TEXT,
  note         TEXT,
  device_id    TEXT NOT NULL,
  op_id        TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  rev          INTEGER NOT NULL DEFAULT 0,
  sync_state   TEXT NOT NULL DEFAULT 'pending' CHECK (sync_state IN ('pending','synced','rejected')),
  sealed       INTEGER NOT NULL DEFAULT 0 CHECK (sealed IN (0,1)),
  CHECK ((type = 'reversal') = (reverses_id IS NOT NULL)),
  CHECK (reverses_id IS NULL OR replaces_id IS NULL),
  CHECK (type <> 'journal' OR voucher_no IS NOT NULL),
  CHECK (type NOT IN ('loan_disbursement','loan_repayment','loan_write_off') OR loan_id IS NOT NULL)
) STRICT;

CREATE INDEX idx_transactions_feed ON transactions (txn_date DESC, created_at DESC, id DESC);
CREATE INDEX idx_transactions_loan ON transactions (loan_id) WHERE loan_id IS NOT NULL;

CREATE TABLE entries (
  transaction_id    TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  line_no           INTEGER NOT NULL CHECK (line_no BETWEEN 0 AND 9),
  ledger_account_id TEXT NOT NULL REFERENCES ledger_accounts(id),
  amount_minor      INTEGER NOT NULL
                      CHECK (amount_minor <> 0 AND amount_minor BETWEEN -10000000000000 AND 10000000000000),
  loan_id           TEXT REFERENCES loans(id),
  PRIMARY KEY (transaction_id, line_no)
) STRICT, WITHOUT ROWID;

CREATE INDEX idx_entries_account ON entries (ledger_account_id, transaction_id, amount_minor);
CREATE INDEX idx_entries_loan ON entries (loan_id, ledger_account_id, amount_minor) WHERE loan_id IS NOT NULL;
```

`amount_minor` is signed: **positive is a debit, negative is a credit**. A balanced transaction sums to zero.

A transaction is posted in three steps inside one SQL transaction: insert the header with `sealed = 0`, insert the lines, set `sealed = 1`. The database checks the accounting rules at sealing, so no code path can post an unbalanced transaction.

```sql
CREATE TRIGGER entries_only_into_open_transaction
BEFORE INSERT ON entries
WHEN (SELECT sealed FROM transactions WHERE id = NEW.transaction_id) = 1
BEGIN SELECT RAISE(ABORT, 'transaction is sealed'); END;

CREATE TRIGGER entries_loan_dimension
BEFORE INSERT ON entries
WHEN (NEW.ledger_account_id IN ('sys_loans_receivable','sys_loans_payable')) <> (NEW.loan_id IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'loan_id is required on, and only on, loan system accounts'); END;

CREATE TRIGGER entries_immutable
BEFORE UPDATE ON entries
BEGIN SELECT RAISE(ABORT, 'entries are immutable'); END;

CREATE TRIGGER entries_no_delete
BEFORE DELETE ON entries
WHEN (SELECT sync_state FROM transactions WHERE id = OLD.transaction_id) IN ('pending','synced')
BEGIN SELECT RAISE(ABORT, 'entries are immutable'); END;

CREATE TRIGGER transactions_start_open
BEFORE INSERT ON transactions
WHEN NEW.sealed <> 0
BEGIN SELECT RAISE(ABORT, 'insert with sealed = 0, then seal'); END;

CREATE TRIGGER transactions_seal
BEFORE UPDATE OF sealed ON transactions
WHEN NEW.sealed = 1 AND OLD.sealed = 0
BEGIN
  SELECT RAISE(ABORT, 'a transaction needs at least two lines')
   WHERE (SELECT count(*) FROM entries WHERE transaction_id = NEW.id) < 2;
  SELECT RAISE(ABORT, 'transaction does not balance')
   WHERE (SELECT sum(amount_minor) FROM entries WHERE transaction_id = NEW.id) <> 0;
  SELECT RAISE(ABORT, 'line currency differs from transaction currency')
   WHERE EXISTS (SELECT 1 FROM entries e JOIN ledger_accounts a ON a.id = e.ledger_account_id
                  WHERE e.transaction_id = NEW.id AND a.currency <> NEW.currency);
  SELECT RAISE(ABORT, 'a reversal cannot be reversed')
   WHERE NEW.reverses_id IS NOT NULL
     AND (SELECT type FROM transactions WHERE id = NEW.reverses_id) = 'reversal';
  SELECT RAISE(ABORT, 'a reversal must negate its original exactly')
   WHERE NEW.reverses_id IS NOT NULL AND EXISTS (
     SELECT 1 FROM entries WHERE transaction_id IN (NEW.id, NEW.reverses_id)
      GROUP BY ledger_account_id, ifnull(loan_id, '') HAVING sum(amount_minor) <> 0);
END;

CREATE TRIGGER transactions_immutable
BEFORE UPDATE OF id, type, txn_date, currency, reverses_id, replaces_id, loan_id, voucher_no,
                 device_id, op_id, created_at, sealed ON transactions
WHEN OLD.sealed = 1
BEGIN SELECT RAISE(ABORT, 'posted transactions are immutable; reverse and replace'); END;

CREATE TRIGGER transactions_no_delete
BEFORE DELETE ON transactions
WHEN OLD.sync_state <> 'rejected'
BEGIN SELECT RAISE(ABORT, 'posted transactions cannot be deleted; reverse instead'); END;
```

Only `note`, `reference_no` and the sync columns stay editable. `rejected` is set by the sync engine alone, when the server refuses an operation that this device had applied optimistically.

### 3.4 Budgets, attachments, settings, reminders

```sql
CREATE TABLE budgets (
  id              TEXT PRIMARY KEY,
  category_id     TEXT REFERENCES ledger_accounts(id),
  effective_month TEXT NOT NULL CHECK (effective_month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  limit_minor     INTEGER NOT NULL CHECK (limit_minor >= 0),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  rev             INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE UNIQUE INDEX uq_budgets ON budgets (ifnull(category_id, ''), effective_month);

CREATE TABLE attachments (
  id              TEXT PRIMARY KEY,
  owner_type      TEXT NOT NULL CHECK (owner_type IN ('transaction','loan','contact','profile')),
  owner_id        TEXT NOT NULL,
  mime_type       TEXT NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
  byte_size       INTEGER NOT NULL CHECK (byte_size BETWEEN 1 AND 5242880),
  sha256          TEXT NOT NULL,
  local_path      TEXT,
  upload_state    TEXT NOT NULL DEFAULT 'queued' CHECK (upload_state IN ('queued','uploading','uploaded','failed')),
  upload_attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER,
  created_at      INTEGER NOT NULL,
  deleted_at      INTEGER,
  rev             INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE INDEX idx_attachments_owner ON attachments (owner_type, owner_id);
CREATE INDEX idx_attachments_upload ON attachments (upload_state, next_attempt_at) WHERE upload_state <> 'uploaded';

CREATE TABLE user_profile (
  id         TEXT PRIMARY KEY CHECK (id = 'main'),
  full_name  TEXT NOT NULL,
  phone      TEXT,
  updated_at INTEGER NOT NULL,
  rev        INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  scope      TEXT NOT NULL CHECK (scope IN ('synced','device')),
  updated_at INTEGER NOT NULL
) STRICT, WITHOUT ROWID;

CREATE TABLE reminders (
  id         TEXT PRIMARY KEY,
  loan_id    TEXT NOT NULL REFERENCES loans(id),
  kind       TEXT NOT NULL CHECK (kind IN ('upcoming','due_today','overdue')),
  fire_date  TEXT NOT NULL,
  fire_at    INTEGER NOT NULL,
  state      TEXT NOT NULL CHECK (state IN ('planned','delivered','cancelled')),
  read_at    INTEGER,
  created_at INTEGER NOT NULL
) STRICT;

CREATE INDEX idx_reminders_state ON reminders (state, fire_at);
```

- **Budgets** apply from `effective_month` until a later row replaces them, so history survives without a monthly copy. A limit of 0 means no budget from that month on. `category_id IS NULL` is the overall budget.
- **Settings** are replaced by migration 2, see 3.5.
- `attachments.owner_id` is polymorphic and has no foreign key. The integrity check in section 6 covers it.

### 3.5 Synchronization tables

```sql
CREATE TABLE outbox (
  seq             INTEGER PRIMARY KEY AUTOINCREMENT,
  op_id           TEXT NOT NULL UNIQUE,
  kind            TEXT NOT NULL,
  payload         TEXT NOT NULL CHECK (json_valid(payload)),
  refs            TEXT NOT NULL CHECK (json_valid(refs)),
  state           TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','in_flight','blocked','done')),
  attempts        INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  last_error      TEXT,
  created_at      INTEGER NOT NULL,
  completed_at    INTEGER
) STRICT;

CREATE INDEX idx_outbox_ready ON outbox (state, seq);

CREATE TABLE sync_conflicts (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('superseded_edit','field_overwritten','invalid_remote','anomaly')),
  entity      TEXT NOT NULL,
  entity_id   TEXT NOT NULL,
  mine        TEXT,
  theirs      TEXT,
  created_at  INTEGER NOT NULL,
  resolved_at INTEGER
) STRICT;

CREATE TABLE sync_kv (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT, WITHOUT ROWID;
```

`sync_kv` holds one pull cursor per collection, `last_synced_at`, `device_id` and `schema_version`.

### 3.6 Views

```sql
CREATE VIEW v_balances AS
SELECT a.id, a.kind, a.class, a.include_in_total,
       ifnull(sum(e.amount_minor), 0) * CASE WHEN a.class IN ('asset','expense') THEN 1 ELSE -1 END AS balance_minor
  FROM ledger_accounts a LEFT JOIN entries e ON e.ledger_account_id = a.id
 GROUP BY a.id;

CREATE VIEW v_live_transactions AS
SELECT t.* FROM transactions t
 WHERE t.type <> 'reversal'
   AND NOT EXISTS (SELECT 1 FROM transactions r WHERE r.reverses_id = t.id);

CREATE VIEW v_loans AS
SELECT l.*,
  (SELECT ifnull(abs(sum(e.amount_minor)), 0) FROM entries e JOIN v_live_transactions t ON t.id = e.transaction_id
    WHERE e.loan_id = l.id AND t.type = 'loan_disbursement') AS principal_minor,
  (SELECT ifnull(sum(e.amount_minor), 0) FROM entries e WHERE e.loan_id = l.id)
    * CASE l.direction WHEN 'provided' THEN 1 ELSE -1 END AS outstanding_minor
  FROM loans l;
```

Status depends on today's date, so it is computed in `domain/loans` from `principal_minor`, `outstanding_minor` and `due_date`. The rules are in FINANCIAL_ENGINE.md section 6.

### 3.5 Migration 2: settings and currency

`settings` becomes a normal synced table with one row per choice. The currency of accounts and categories may change until the first transaction exists.

<!-- Compared with src/database/migrations/002-settings.ts by a test. -->
```sql migration-2
DROP TABLE settings;

CREATE TABLE settings (
  id         TEXT PRIMARY KEY,
  value      TEXT,
  updated_at INTEGER NOT NULL,
  rev        INTEGER NOT NULL DEFAULT 0
) STRICT;

DROP TRIGGER ledger_accounts_identity_immutable;

CREATE TRIGGER ledger_accounts_identity_immutable
BEFORE UPDATE OF kind, class, currency ON ledger_accounts
WHEN NEW.kind <> OLD.kind OR NEW.class <> OLD.class
  OR (NEW.currency <> OLD.currency AND EXISTS (SELECT 1 FROM transactions))
BEGIN SELECT RAISE(ABORT, 'kind and class are immutable, and currency is once a transaction exists'); END;
```

- **Synced settings:** `currency` and `default_account`. A missing row means the default: BDT, and the account used last.
- **Device settings:** appearance, language, date format, first day of the week, reminders. Some are needed before sign-in, so all of them live in the separate encrypted `device.db` (table `kv`), together with the login session.
- **Known limit:** if a second device records something offline while the first one still changes the currency, the second device keeps its currency and the difference appears under "Needs your attention". This needs two devices, no synced record at all, and a currency change.

## 4. Firestore schema

```
users/{uid}
├── meta/sync                 { seq, schemaVersion }
├── meta/deletion             { requestedAt }            only during account deletion
├── profile/main              { fullName, phone, rev, seq, opId }
├── settings/{id}             { value, rev, seq, opId }        currency, default_account
├── ledgerAccounts/{id}       mirrors ledger_accounts
├── transactions/{id}         header + lines: [{ a: accountId, m: amountMinor, l: loanId | null }]
├── contacts/{id}   loans/{id}   budgets/{id}
├── attachments/{id}          metadata only; the file is in Cloud Storage
└── ops/{opId}                { seq, deviceId, at }      receipt for exactly-once application
```

- Every synced document has `seq` (position in the user's change stream), `opId` (operation that last wrote it), `rev` and `v` (document schema version).
- Optional fields with no value are omitted, not stored as `null`. The security rules rely on this for `reversesId`. The one exception is `l` inside a line.
- Lines are embedded, so one document write is one atomic, immutable, balanced transaction and costs one write.
- Pull queries are `where('seq','>',cursor).orderBy('seq').limit(200)`. The automatic single-field index is enough; no composite index is required.
- Indexing is disabled on `lines`, `note` and `address`, which are never queried remotely.
- Storage path: `users/{uid}/attachments/{attachmentId}`.

## 5. Deterministic identifiers

These rows can be created on two offline devices independently. A deterministic ID makes both creations the same document.

| Row | ID |
|---|---|
| System accounts | `sys_opening_equity`, `sys_adjustments`, `sys_loans_receivable`, `sys_loans_payable` |
| Seeded categories | `cat_<slug>`, for example `cat_food`, `cat_transfer_fees`, `cat_loan_write_off`, `cat_loan_forgiven` |
| Seeded cash account | `acc_cash` |
| Reversal of transaction X | `rev_<X>` |
| Budget | `bud_<categoryId or all>_<YYYY-MM>` |
| Reminder | `rem_<loanId>_<kind>_<YYYY-MM-DD>` |

`rev_<X>` is what stops a double reversal: two devices correcting the same transaction collide on the same ID instead of both succeeding.

## 6. Integrity check

It runs after each migration, after a full restore, and on demand from Settings. A failure shows an error state and is never repaired silently.

1. `PRAGMA integrity_check` and `PRAGMA foreign_key_check` are clean.
2. `SELECT sum(amount_minor) FROM entries` is 0.
3. No committed transaction has `sealed = 0`.
4. Account balances over all entries equal those over `v_live_transactions` only.
5. No live transaction refers to a deleted ledger account.
6. Each attachment's owner exists.

## 7. Migrations and connections

- Numbered, forward-only migrations tracked by `PRAGMA user_version`. Each runs in a transaction. A released migration is never edited.
- Open sequence for **every** connection: check `PRAGMA cipher_version`, then `PRAGMA key`, `journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000`.
- **Do not use `withExclusiveTransactionAsync()`.** Expo documents that it opens a new connection on which `foreign_keys = ON` does not apply. Writes go through `db.write()` in `src/database/database.ts`: one write connection, `BEGIN IMMEDIATE`, and a queue, so unrelated statements cannot join an open transaction. Reads use a second connection.
- Verified scenarios for migration 1: balanced posting, rejection of unbalanced, single-line and sealed writes, reversal with replacement, double and inexact reversal, loan dimension rules, partial repayment, immutability, removal of a rejected operation, and the integrity check.
