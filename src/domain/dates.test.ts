import { addDays, addMonths, formatDate, isLocalDate, localDate, monthDays, monthRange, toLocalDate } from './dates';

test.each(['2026-12-28', '2028-02-29', '2000-02-29'])('accepts %s', (d) => expect(isLocalDate(d)).toBe(true));

test.each(['2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '26-1-1', '2026-12-28T00:00', ''])(
  'rejects %p',
  (d) => expect(isLocalDate(d)).toBe(false)
);

test('uses the wall clock, also just after midnight', () => {
  expect(toLocalDate(new Date(2026, 11, 28, 0, 1))).toBe('2026-12-28');
  expect(toLocalDate(new Date(2026, 11, 28, 23, 59))).toBe('2026-12-28');
});

test('adds days across months, years and leap days', () => {
  expect(addDays(localDate('2026-12-31'), 1)).toBe('2027-01-01');
  expect(addDays(localDate('2028-02-28'), 1)).toBe('2028-02-29');
  expect(addDays(localDate('2026-03-01'), -1)).toBe('2026-02-28');
});

test('formats', () => {
  expect(formatDate(localDate('2026-12-28'), 'DD/MM/YYYY')).toBe('28/12/2026');
  expect(formatDate(localDate('2026-12-28'), 'MM/DD/YYYY')).toBe('12/28/2026');
});

test('months: first day, range and calendar grid', () => {
  expect(addMonths(localDate('2026-01-31'), 1)).toBe('2026-02-01');
  expect(addMonths(localDate('2026-01-15'), -1)).toBe('2025-12-01');
  expect(monthRange(localDate('2028-02-10'))).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  const grid = monthDays(localDate('2026-12-28'));
  expect(grid.indexOf(localDate('2026-12-01'))).toBe(2);
  expect(grid).toHaveLength(33);
});
