import { localDate } from './dates';
import { localInstant, planReminders, type ReminderRules } from './reminders';

const rules: ReminderRules = { on: true, time: '09:00', advanceDays: [3, 1], overdue: true };
const loan = (dueDate: string, id = 'L') => ({ id, direction: 'provided' as const, dueDate: localDate(dueDate) });
const days = (due: string, change: Partial<ReminderRules> = {}) => planReminders([loan(due)], { ...rules, ...change }).map((r) => `${r.kind} ${r.date}`);

test('before, on and after the due date', () => {
  expect(days('2027-01-10')).toEqual([
    'upcoming 2027-01-07', 'upcoming 2027-01-09', 'due_today 2027-01-10', 'overdue 2027-01-11', 'overdue 2027-01-13',
    'overdue 2027-01-17', 'overdue 2027-01-24', 'overdue 2027-01-31', 'overdue 2027-02-07',
  ]);
});

test('month ends and leap days', () => {
  expect(days('2028-03-01', { overdue: false })).toEqual(['upcoming 2028-02-27', 'upcoming 2028-02-29', 'due_today 2028-03-01']);
  expect(days('2027-03-01', { overdue: false })[1]).toBe('upcoming 2027-02-28');
});

test('follows the choices, and a day chosen twice counts once', () => {
  expect(days('2027-01-10', { on: false })).toEqual([]);
  expect(days('2027-01-10', { advanceDays: [], overdue: false })).toEqual(['due_today 2027-01-10']);
  expect(days('2027-01-10', { advanceDays: [1, 1], overdue: false })).toHaveLength(2);
});

test('the same loan always gives the same IDs, and several loans are sorted by time', () => {
  const loans = [loan('2027-02-01', 'B'), loan('2027-01-10', 'A')];
  const plan = planReminders(loans, rules);
  expect(planReminders(loans, rules)).toEqual(plan);
  expect(new Set(plan.map((r) => r.id)).size).toBe(plan.length);
  expect(plan.map((r) => r.fireAt)).toEqual(plan.map((r) => r.fireAt).toSorted((a, b) => a - b));
});

test('fires at the wall-clock time of the device, also across daylight saving', () => {
  for (const day of ['2027-01-10', '2027-03-28', '2027-03-14', '2027-07-01', '2027-10-31']) {
    const at = new Date(localInstant(localDate(day), '09:30'));
    expect([at.getHours(), at.getMinutes(), at.getDate()]).toEqual([9, 30, Number(day.slice(8))]);
  }
});
