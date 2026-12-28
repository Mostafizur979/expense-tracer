import { type LocalDate, toLocalDate } from '@/domain/dates';
import { isOpen, type LoanDirection, loanStatus } from '@/domain/loans';
import type { Minor } from '@/domain/money';
import { planReminders, type ReminderKind, type ReminderRules } from '@/domain/reminders';

import type { Database, SqlValue } from '../database';
import { query, runQuery } from '../query';
import { allLoans } from './loans';

export type ReminderRow = {
  id: string;
  loan_id: string;
  kind: ReminderKind;
  fire_date: LocalDate;
  fire_at: number;
  read_at: number | null;
  direction: LoanDirection;
  contact_name: string;
  outstanding_minor: Minor;
  due_date: LocalDate;
};

const SQL = `SELECT r.id, r.loan_id, r.kind, r.fire_date, r.fire_at, r.read_at, l.direction, c.full_name AS contact_name, l.outstanding_minor, l.due_date
               FROM reminders r JOIN v_loans l ON l.id = r.loan_id JOIN contacts c ON c.id = l.contact_id`;
const TABLES = ['reminders', 'loans', 'contacts', 'entries'];

/** Reminders whose time has come, newest first. */
export const deliveredReminders = query<ReminderRow>(TABLES, `${SQL} WHERE r.state = 'delivered' ORDER BY r.fire_at DESC, r.id LIMIT 200`);
/** Reminders still to come, earliest first. */
export const nextReminders = (limit: number) => query<ReminderRow>(TABLES, `${SQL} WHERE r.state = 'planned' ORDER BY r.fire_at, r.id LIMIT ?`, [limit]);
export const unreadReminders = query<{ n: number }>(['reminders'], "SELECT count(*) AS n FROM reminders WHERE state = 'delivered' AND read_at IS NULL");

export const markReminderRead = (db: Database, id: string) =>
  db.write((tx) => tx.run('UPDATE reminders SET read_at = ? WHERE id = ? AND read_at IS NULL', [Date.now(), id]));
export const markAllRemindersRead = (db: Database) =>
  db.write((tx) => tx.run("UPDATE reminders SET read_at = ? WHERE state = 'delivered' AND read_at IS NULL", [Date.now()]));

const KEEP_MS = 180 * 24 * 60 * 60 * 1000;
type Stored = { id: string; loan_id: string; fire_at: number; state: 'planned' | 'delivered' | 'cancelled' };

/**
 * Makes the stored reminders match the open loans. The system never tells a closed app that an alert was
 * shown, so a reminder counts as delivered when its time has passed and the loan is still open. Running
 * it again changes nothing.
 */
export async function reconcileReminders(db: Database, rules: ReminderRules, now = Date.now()): Promise<void> {
  const today = toLocalDate(new Date(now));
  const loans = await runQuery(db, allLoans);
  const created = new Map((await db.all<{ id: string; created_at: number }>('SELECT id, created_at FROM loans')).map((l) => [l.id, l.created_at]));
  const open = loans.filter((l) => isOpen(loanStatus({ principal: l.principal_minor, outstanding: l.outstanding_minor, dueDate: l.due_date }, today)));
  const stored = new Map((await db.all<Stored>('SELECT id, loan_id, fire_at, state FROM reminders')).map((r) => [r.id, r]));
  const plan = planReminders(open.map((l) => ({ id: l.id, direction: l.direction, dueDate: l.due_date })), rules);

  const changes: [sql: string, params: SqlValue[]][] = [];
  const wanted = new Set<string>();
  /** A loan that arrives late, for example on a new phone, gets only its latest missed reminder. */
  const missed = new Map<string, (typeof plan)[number]>();
  const insert = (r: (typeof plan)[number], state: string) =>
    changes.push([
      `INSERT INTO reminders (id, loan_id, kind, fire_date, fire_at, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET fire_at = excluded.fire_at, state = excluded.state`,
      [r.id, r.loanId, r.kind, r.date, r.fireAt, state, now],
    ]);

  for (const r of plan) {
    wanted.add(r.id);
    const old = stored.get(r.id);
    if (old?.state === 'delivered') continue;
    if (r.fireAt > now) {
      if (old?.state !== 'planned' || old.fire_at !== r.fireAt) insert(r, 'planned');
    } else if (old?.state === 'planned') insert(r, 'delivered');
    else if (r.fireAt >= now - KEEP_MS && r.date >= toLocalDate(new Date(created.get(r.loanId)!))) missed.set(r.loanId, r);
  }
  for (const r of missed.values()) {
    const later = [...stored.values()].some((s) => s.loan_id === r.loanId && s.state === 'delivered' && s.fire_at >= r.fireAt);
    if (!later) insert(r, 'delivered');
  }
  for (const r of stored.values()) {
    if (r.state === 'planned' && !wanted.has(r.id)) changes.push(["UPDATE reminders SET state = 'cancelled' WHERE id = ?", [r.id]]);
    else if (r.state !== 'planned' && r.fire_at < now - KEEP_MS) changes.push(['DELETE FROM reminders WHERE id = ?', [r.id]]);
  }
  if (changes.length === 0) return;
  await db.write(async (tx) => {
    for (const [sql, params] of changes) await tx.run(sql, params);
  });
}
