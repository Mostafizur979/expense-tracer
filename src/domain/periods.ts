import { addDays, addMonths, type LocalDate, localDate, monthRange, type WeekStart, weekday } from './dates';
import { type Minor, minor } from './money';

export const PERIODS = ['day', 'week', 'month', 'year'] as const;
export type PeriodKind = (typeof PERIODS)[number];
export type Range = { from: LocalDate; to: LocalDate };

export function periodOf(kind: PeriodKind, date: LocalDate, weekStart: WeekStart): Range {
  switch (kind) {
    case 'day':
      return { from: date, to: date };
    case 'week': {
      const from = addDays(date, -((weekday(date) - weekStart + 7) % 7));
      return { from, to: addDays(from, 6) };
    }
    case 'month':
      return monthRange(date);
    case 'year':
      return { from: localDate(`${date.slice(0, 4)}-01-01`), to: localDate(`${date.slice(0, 4)}-12-31`) };
  }
}

/** A date in the period `count` steps later, or earlier when negative. */
export function movePeriod(kind: PeriodKind, date: LocalDate, count: number): LocalDate {
  return kind === 'day' ? addDays(date, count) : kind === 'week' ? addDays(date, count * 7) : addMonths(date, kind === 'month' ? count : count * 12);
}

/**
 * How a period is divided in a chart. A day is shown together with the six before it, because one bar says
 * nothing. A month is divided into blocks of seven days, which always start on the first.
 */
export function bucketsOf(kind: PeriodKind, { from, to }: Range): Range[] {
  if (kind === 'year') return Array.from({ length: 12 }, (_, i) => monthRange(addMonths(from, i)));
  const size = kind === 'month' ? 7 : 1;
  const buckets: Range[] = [];
  for (let start = kind === 'day' ? addDays(to, -6) : from; start <= to; start = addDays(start, size)) {
    const end = addDays(start, size - 1);
    buckets.push({ from: start, to: end < to ? end : to });
  }
  return buckets;
}

export type DayTotals = { date: LocalDate; income: number; expense: number };
export type BucketTotals = Range & { income: Minor; expense: Minor };

export const fillBuckets = (buckets: readonly Range[], days: readonly DayTotals[]): BucketTotals[] =>
  buckets.map(({ from, to }) => {
    const inside = days.filter((d) => d.date >= from && d.date <= to);
    const sum = (key: 'income' | 'expense') => minor(inside.reduce((total, d) => total + d[key], 0));
    return { from, to, income: sum('income'), expense: sum('expense') };
  });

/** The balance at the end of each part, going back from the balance after the last change. */
export function closingBalances(buckets: readonly Range[], changes: readonly { date: LocalDate; change: number }[], now: number): Minor[] {
  return buckets.map(({ to }) => minor(now - changes.reduce((sum, c) => sum + (c.date > to ? c.change : 0), 0)));
}

/** A round step that divides `span` into at most `parts` pieces. */
export function axisStep(span: number, parts = 4): number {
  const rough = Math.max(span, 1) / parts;
  const size = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((n) => n * size).find((step) => step >= rough * 0.999999)!;
}

/** Change against another period in whole percent. Null when there is nothing to compare with. */
export const changePercent = (now: number, before: number): number | null => (before === 0 ? null : Math.round(((now - before) * 100) / Math.abs(before)));
