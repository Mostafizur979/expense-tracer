import type { Minor } from './money';

/** Spreadsheets run text that starts with these as a formula. The apostrophe makes them show it instead. */
const FORMULA = /^[=+\-@\t\r]/;

const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

/** Text is made harmless; amounts stay numbers that a spreadsheet can add up. */
const cell = (value: string | { amount: Minor } | null): string => {
  if (value === null) return '';
  if (typeof value === 'string') return quote(FORMULA.test(value) ? `'${value}` : value);
  const digits = String(Math.abs(value.amount)).padStart(3, '0');
  return `${value.amount < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`;
};

export type CsvValue = Parameters<typeof cell>[0];

/** The mark at the start tells Excel that the file is UTF-8, which Bangla text needs. */
export const toCsv = (rows: readonly (readonly CsvValue[])[]): string => `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
