import { localDate } from './dates';
import { axisStep, bucketsOf, changePercent, closingBalances, fillBuckets, movePeriod, periodOf } from './periods';

const d = localDate;
const text = (r: { from: string; to: string }) => `${r.from} ${r.to}`;

test('periods around month and year ends', () => {
  // 1 January 2027 is a Friday.
  expect(([0, 1, 6] as const).map((start) => text(periodOf('week', d('2027-01-01'), start)))).toEqual([
    '2026-12-27 2027-01-02', '2026-12-28 2027-01-03', '2026-12-26 2027-01-01',
  ]);
  expect(text(periodOf('month', d('2028-02-10'), 0))).toBe('2028-02-01 2028-02-29');
  expect(text(periodOf('year', d('2027-06-10'), 0))).toBe('2027-01-01 2027-12-31');
  expect(movePeriod('month', d('2027-01-31'), 1)).toBe('2027-02-01');
  expect(movePeriod('year', d('2028-02-29'), -1)).toBe('2027-02-01');
});

test('the parts of a period cover each day exactly once', () => {
  for (const kind of ['week', 'month', 'year'] as const) {
    for (const date of ['2027-02-10', '2028-02-29', '2026-12-31']) {
      const range = periodOf(kind, d(date), 1);
      const parts = bucketsOf(kind, range);
      expect([parts[0].from, parts.at(-1)!.to]).toEqual([range.from, range.to]);
      parts.slice(1).forEach((p, i) => expect(Date.parse(p.from) - Date.parse(parts[i].to)).toBe(86_400_000));
    }
  }
  expect(bucketsOf('month', periodOf('month', d('2027-02-01'), 0))).toHaveLength(4);
  expect(bucketsOf('day', periodOf('day', d('2027-01-02'), 0))[0].from).toBe('2026-12-27');
});

test('days are added up in their part', () => {
  const parts = bucketsOf('month', periodOf('month', d('2027-01-01'), 0));
  const filled = fillBuckets(parts, [{ date: d('2027-01-07'), income: 5, expense: 1 }, { date: d('2027-01-08'), income: 0, expense: 2 }, { date: d('2027-01-31'), income: 1, expense: 0 }]);
  expect(filled.map((b) => [b.income, b.expense])).toEqual([[5, 1], [0, 2], [0, 0], [0, 0], [1, 0]]);
});

test('percent change', () => {
  expect([changePercent(150, 100), changePercent(50, 100), changePercent(5, 0), changePercent(50, -100)]).toEqual([50, -50, null, 150]);
});

test('earlier balances are worked out backwards', () => {
  const parts = bucketsOf('week', periodOf('week', d('2027-01-05'), 0)).slice(0, 3);
  const changes = [{ date: d('2027-01-04'), change: 50 }, { date: d('2027-01-05'), change: -20 }, { date: d('2027-02-01'), change: 5 }];
  expect(closingBalances(parts, changes, 135)).toEqual([100, 150, 130]);
});

test('axis steps are round and few', () => {
  expect([0, 3, 40, 41, 999, 123_456].map((n) => axisStep(n))).toEqual([0.5, 1, 10, 20, 500, 50_000]);
});
