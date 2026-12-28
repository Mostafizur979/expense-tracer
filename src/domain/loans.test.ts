import { localDate } from './dates';
import { sumLines } from './ledger';
import { disbursementLines, loanStatus, repaymentLines, writeOffLines } from './loans';
import { minor } from './money';

const today = localDate('2026-12-28');

test.each([
  [1000, 1000, '2026-12-29', 'active'],
  [1000, 1000, '2026-12-28', 'active'],
  [1000, 1000, '2026-12-27', 'overdue'],
  [1000, 400, '2026-12-28', 'partially_paid'],
  [1000, 400, '2026-12-27', 'overdue'],
  [1000, 0, '2026-12-01', 'paid'],
  [1000, -5, '2026-12-01', 'overpaid'],
  [0, 0, '2026-12-01', 'cancelled'],
  [0, -5, '2026-12-01', 'overpaid'],
])('principal %d, outstanding %d, due %s is %s', (principal, outstanding, dueDate, expected) =>
  expect(loanStatus({ principal, outstanding, dueDate: localDate(dueDate) }, today)).toBe(expected)
);

test.each(['received', 'provided'] as const)('%s: money moves one way when lent and back when repaid', (direction) => {
  const given = disbursementLines(direction, 'cash', minor(500), 'L');
  const back = repaymentLines(direction, 'cash', minor(500), 'L');
  const cash = (lines: typeof given) => lines.find((l) => l.accountId === 'cash')!.amount;
  expect(cash(given)).toBe(direction === 'provided' ? -500 : 500);
  expect(cash(back)).toBe(-cash(given));
  for (const lines of [given, back, writeOffLines(direction, minor(500), 'L'), disbursementLines(direction, null, minor(500), 'L')]) {
    expect(sumLines(lines)).toBe(0);
    expect(lines.filter((l) => l.loanId)).toHaveLength(1);
  }
});
