import type { Database, SqlValue, Writer } from './database';

export type Fields = Record<string, unknown>;
/** `ifAbsent` marks seeded rows, which another device may already have created. */
export type DocCreate = { path: string; data: Fields; ifAbsent?: true };
/** `base` holds the values before the change, which a merge with another device's change needs. */
export type DocPatch = { path: string; base: Fields; set: Fields };

/** What one user action must do on the server, written in the same SQL transaction as the rows it describes. */
export type Operation = {
  opId: string;
  kind: string;
  creates: DocCreate[];
  patches: DocPatch[];
  refs: Set<string>;
};

/** Tables whose rows are copied to Firestore field by field. Transactions are handled on their own. */
export const SYNCED = {
  ledger_accounts: {
    collection: 'ledgerAccounts',
    columns: [
      'id', 'kind', 'class', 'name', 'currency', 'icon', 'color', 'sort_order', 'account_type', 'include_in_total',
      'overdraft_policy', 'credit_limit_minor', 'is_default', 'archived_at', 'deleted_at', 'created_at', 'updated_at',
    ],
  },
  contacts: {
    collection: 'contacts',
    columns: ['id', 'full_name', 'phone', 'email', 'address', 'notes', 'archived_at', 'deleted_at', 'created_at', 'updated_at'],
  },
  budgets: { collection: 'budgets', columns: ['id', 'category_id', 'effective_month', 'limit_minor', 'created_at', 'updated_at'] },
  settings: { collection: 'settings', columns: ['id', 'value', 'updated_at'] },
  loans: { collection: 'loans', columns: ['id', 'direction', 'contact_id', 'due_date', 'note', 'created_at', 'updated_at'] },
  attachments: {
    collection: 'attachments',
    columns: ['id', 'owner_type', 'owner_id', 'mime_type', 'byte_size', 'sha256', 'created_at', 'deleted_at'],
  },
  user_profile: { collection: 'profile', columns: ['id', 'full_name', 'phone', 'updated_at'] },
} as const;

export type SyncedTable = keyof typeof SYNCED;
type Row = Record<string, SqlValue>;

export const camel = (name: string) => name.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
export const snake = (name: string) => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Adds a finished operation to the queue, in the transaction that made its changes. */
export async function enqueue(tx: Writer, op: Operation): Promise<void> {
  if (op.creates.length + op.patches.length === 0) return;
  await tx.run('INSERT INTO outbox (op_id, kind, payload, refs, created_at) VALUES (?, ?, ?, ?, ?)', [
    op.opId,
    op.kind,
    JSON.stringify({ creates: op.creates, patches: op.patches }),
    JSON.stringify([...op.refs]),
    Date.now(),
  ]);
}

export const newOperation = (opId: string, kind: string): Operation => ({ opId, kind, creates: [], patches: [], refs: new Set() });

/** Runs `work` and queues its operation. Returns undefined, changing nothing, when this opId was already used. */
export function runOperation<T>(
  db: Database,
  opId: string,
  kind: string,
  work: (tx: Writer, op: Operation) => Promise<T>
): Promise<T | undefined> {
  return db.write(async (tx) => {
    if (await tx.first('SELECT 1 AS used FROM outbox WHERE op_id = ?', [opId])) return undefined;
    const op = newOperation(opId, kind);
    const result = await work(tx, op);
    await enqueue(tx, op);
    return result;
  });
}

export async function insertRow(tx: Writer, table: string, row: Row): Promise<void> {
  const columns = Object.keys(row);
  if (!columns.every((c) => /^[a-z_0-9]+$/.test(c))) throw new Error('Invalid column name');
  const marks = columns.map(() => '?').join(', ');
  await tx.run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${marks})`, Object.values(row));
}

/** Inserts a row and adds the matching document to the operation. */
export async function createEntity(tx: Writer, op: Operation, table: SyncedTable, row: Row, options: { ifAbsent?: true } = {}) {
  await insertRow(tx, table, row);
  const { collection, columns } = SYNCED[table];
  // Read back, so that values filled in by the database reach the server too.
  const stored = (await tx.first<Row>(`SELECT * FROM ${table} WHERE id = ?`, [row.id]))!;
  const data = Object.fromEntries(columns.filter((c) => stored[c] != null).map((c) => [camel(c), stored[c]]));
  op.creates.push({ path: `${collection}/${row.id}`, data, ...options });
  op.refs.add(String(row.id));
}

/** Updates the given columns and records old and new values, which sync needs to merge field by field. */
export async function patchEntity(tx: Writer, op: Operation, table: SyncedTable, id: string, changes: Row) {
  const row = await tx.first<Row>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  if (!row) throw new Error(`${table} row not found`);
  const allowed: readonly string[] = SYNCED[table].columns;
  const changed = Object.entries(changes).filter(([column, value]) => {
    if (!allowed.includes(column)) throw new Error(`Column ${column} is not synced`);
    return row[column] !== value;
  });
  if (changed.length === 0) return;
  if ('updated_at' in row) changed.push(['updated_at', Date.now()]);
  await tx.run(`UPDATE ${table} SET ${changed.map(([c]) => `${c} = ?`).join(', ')} WHERE id = ?`, [...changed.map(([, v]) => v), id]);
  op.patches.push({
    path: `${SYNCED[table].collection}/${id}`,
    base: Object.fromEntries(changed.map(([c]) => [camel(c), row[c]])),
    set: Object.fromEntries(changed.map(([c, v]) => [camel(c), v])),
  });
  op.refs.add(id);
}
