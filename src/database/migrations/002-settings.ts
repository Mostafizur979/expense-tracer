/** Identical to the SQL in docs/DATABASE_DESIGN.md section 3.5. Never edit after release: add a new migration. */
export const settings = `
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
`;
