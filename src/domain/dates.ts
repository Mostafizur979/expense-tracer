declare const localDateBrand: unique symbol;

/** A calendar date, YYYY-MM-DD, in the user's own calendar. It is never converted between timezones. */
export type LocalDate = string & { readonly [localDateBrand]: true };

const pad = (n: number) => String(n).padStart(2, '0');

export function isLocalDate(text: string): text is LocalDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function localDate(text: string): LocalDate {
  if (!isLocalDate(text)) throw new RangeError(`Not a calendar date: ${text}`);
  return text;
}

/** The date shown by a wall clock on this device. */
export function toLocalDate(instant: Date): LocalDate {
  return localDate(`${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`);
}

/** Calendar arithmetic is done in UTC so daylight saving can never skip or repeat a day. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return localDate(shifted.toISOString().slice(0, 10));
}

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

export function formatDate(date: LocalDate, format: DateFormat): string {
  const [year, month, day] = date.split('-');
  return format.replace('YYYY', year).replace('MM', month).replace('DD', day);
}

/** The first day of another month. */
export function addMonths(date: LocalDate, months: number): LocalDate {
  const shifted = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  shifted.setUTCMonth(shifted.getUTCMonth() + months);
  return localDate(shifted.toISOString().slice(0, 10));
}

export function monthRange(date: LocalDate): { from: LocalDate; to: LocalDate } {
  return { from: localDate(`${date.slice(0, 7)}-01`), to: addDays(addMonths(date, 1), -1) };
}

/** Sunday, Monday or Saturday, as in JavaScript's getDay(). */
export const WEEK_STARTS = [0, 1, 6] as const;
export type WeekStart = (typeof WEEK_STARTS)[number];

/** 0 is Sunday. */
export const weekday = (date: LocalDate): number => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Days for a calendar grid, with nulls before the first day. */
export function monthDays(date: LocalDate, weekStart: WeekStart = 0): (LocalDate | null)[] {
  const { from, to } = monthRange(date);
  const blanks = (weekday(from) - weekStart + 7) % 7;
  const days = Number(to.slice(8));
  return [...Array<null>(blanks).fill(null), ...Array.from({ length: days }, (_, i) => addDays(from, i))];
}
