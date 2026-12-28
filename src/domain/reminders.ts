import { addDays, type LocalDate } from './dates';
import type { LoanDirection } from './loans';

/** docs/NOTIFICATION_SYSTEM.md section 2. */
export type ReminderKind = 'upcoming' | 'due_today' | 'overdue';

export const ADVANCE_DAYS = [7, 3, 1] as const;
const OVERDUE_DAYS = [1, 3, 7, 14, 21, 28];

export type ReminderRules = {
  on: boolean;
  /** Local wall-clock time, HH:MM. */
  time: string;
  /** Days before the due date. */
  advanceDays: readonly number[];
  overdue: boolean;
};

export type OpenLoan = { id: string; direction: LoanDirection; dueDate: LocalDate };
export type Reminder = { id: string; loanId: string; kind: ReminderKind; date: LocalDate; fireAt: number };

/** The moment a clock on this device shows `time` on `date`. Follows the device's timezone and daylight saving. */
export function localInstant(date: LocalDate, time: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).getTime();
}

/** Every reminder the open loans should have, earliest first, whether its time has come or not. */
export function planReminders(loans: readonly OpenLoan[], rules: ReminderRules): Reminder[] {
  if (!rules.on) return [];
  return loans
    .flatMap(({ id, dueDate }) => {
      const at = (kind: ReminderKind, days: number): Reminder => {
        const date = addDays(dueDate, days);
        return { id: `rem_${id}_${kind}_${date}`, loanId: id, kind, date, fireAt: localInstant(date, rules.time) };
      };
      return [
        ...[...new Set(rules.advanceDays)].map((days) => at('upcoming', -days)),
        at('due_today', 0),
        ...(rules.overdue ? OVERDUE_DAYS.map((days) => at('overdue', days)) : []),
      ];
    })
    .sort((a, b) => a.fireAt - b.fireAt || (a.id < b.id ? -1 : 1));
}
