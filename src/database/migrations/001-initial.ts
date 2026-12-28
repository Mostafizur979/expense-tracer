/** Identical to the SQL in docs/DATABASE_DESIGN.md section 3. Never edit after release: add a new migration. */
export const initial = `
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
`;
