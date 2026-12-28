import { formatDate, type LocalDate, weekday } from '@/domain/dates';
import type { PeriodKind, Range } from '@/domain/periods';
import { type TextKey, useDigits, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';

/** Names for periods and for the parts of a chart. */
export function usePeriodLabels() {
  const t = useT();
  const digits = useDigits();
  const format = usePreferences((s) => s.dateFormat);
  const day = (date: LocalDate) => digits(formatDate(date, format));
  const month = (date: LocalDate) => t(`month.${Number(date.slice(5, 7))}` as TextKey);
  const number = (date: LocalDate) => digits(String(Number(date.slice(8))));
  const span = ({ from, to }: Range) => (from === to ? day(from) : `${day(from)} – ${day(to)}`);
  return {
    day,
    month,
    period: (kind: PeriodKind, range: Range) =>
      kind === 'year' ? digits(range.from.slice(0, 4)) : kind === 'month' ? `${month(range.from)} ${digits(range.from.slice(0, 4))}` : span(range),
    /** Short, for the axis. */
    part: (kind: PeriodKind, range: Range) =>
      kind === 'year'
        ? t(`monthShort.${Number(range.from.slice(5, 7))}` as TextKey)
        : kind === 'month'
          ? `${number(range.from)}–${number(range.to)}`
          : t(`weekday.${weekday(range.from)}` as TextKey),
    /** Complete, for the table. */
    partTitle: (kind: PeriodKind, range: Range) => (kind === 'year' ? month(range.from) : span(range)),
  };
}
