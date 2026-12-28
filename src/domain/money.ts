declare const minorBrand: unique symbol;

/** An amount in integer minor units (paisa for BDT). */
export type Minor = number & { readonly [minorBrand]: true };

export const MAX_MINOR = 10_000_000_000_000;

type Currency = { symbol: string; decimals: number; grouping: 'south-asian' | 'western' };

export const CURRENCIES = {
  BDT: { symbol: '৳', decimals: 2, grouping: 'south-asian' },
  INR: { symbol: '₹', decimals: 2, grouping: 'south-asian' },
  USD: { symbol: '$', decimals: 2, grouping: 'western' },
  EUR: { symbol: '€', decimals: 2, grouping: 'western' },
} as const satisfies Record<string, Currency>;

export type CurrencyCode = keyof typeof CURRENCIES;
export type Digits = 'latin' | 'bangla';

const BANGLA_ZERO = 0x09e6;

export function toLatinDigits(text: string): string {
  return text.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - BANGLA_ZERO));
}

export function toBanglaDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => String.fromCharCode(BANGLA_ZERO + Number(d)));
}

export function minor(value: number): Minor {
  if (!Number.isSafeInteger(value)) throw new RangeError('Money must be a safe integer of minor units');
  return value as Minor;
}

export type ParseAmountError = 'empty' | 'invalid' | 'zero' | 'too_large';
export type ParseAmountResult = { ok: true; value: Minor } | { ok: false; error: ParseAmountError };

/** Text to integer minor units without ever passing through a floating-point amount. */
export function parseAmount(text: string, currency: CurrencyCode = 'BDT'): ParseAmountResult {
  const { decimals } = CURRENCIES[currency];
  const clean = toLatinDigits(text).trim();
  if (clean === '') return { ok: false, error: 'empty' };

  const match = /^(\d[\d, ]*)?(?:\.(\d*))?$/.exec(clean);
  const whole = (match?.[1] ?? '').replace(/[, ]/g, '');
  const fraction = match?.[2] ?? '';
  if (!match || (whole === '' && fraction === '') || fraction.length > decimals) {
    return { ok: false, error: 'invalid' };
  }

  const digits = (whole + fraction.padEnd(decimals, '0')).replace(/^0+/, '');
  if (digits === '') return { ok: false, error: 'zero' };
  if (digits.length > 14 || Number(digits) > MAX_MINOR) return { ok: false, error: 'too_large' };
  return { ok: true, value: minor(Number(digits)) };
}

function group(whole: string, grouping: Currency['grouping']): string {
  const pattern = grouping === 'western' ? /\B(?=(\d{3})+$)/g : /\B(?=(\d{2})*\d{3}$)/g;
  return whole.replace(pattern, ',');
}

const SHORT = {
  'south-asian': [[10_000_000, 'Cr'], [100_000, 'L'], [1_000, 'K']],
  western: [[1_000_000_000, 'B'], [1_000_000, 'M'], [1_000, 'K']],
} as const;
const BANGLA_UNITS: Record<string, string> = { Cr: ' কোটি', L: ' লাখ', K: ' হা.' };

/** A rounded amount in whole units for the axis of a chart, such as 1.5L. Never for a figure of its own. */
export function shortAmount(units: number, { currency = 'BDT', digits = 'latin' }: FormatOptions = {}): string {
  const [size, unit] = SHORT[CURRENCIES[currency].grouping].find(([limit]) => Math.abs(units) >= limit) ?? [1, ''];
  const text = String(Math.round((units / size) * 10) / 10).replace('-', '−');
  return digits === 'bangla' ? toBanglaDigits(text) + (BANGLA_UNITS[unit] ?? unit) : text + unit;
}

export type FormatOptions = { currency?: CurrencyCode; digits?: Digits; showPlus?: boolean };

export function formatMoney(value: Minor, options: FormatOptions = {}): string {
  const { currency = 'BDT', digits = 'latin', showPlus = false } = options;
  const { symbol, decimals, grouping } = CURRENCIES[currency];
  const text = String(Math.abs(value)).padStart(decimals + 1, '0');
  const cut = text.length - decimals;
  const amount = `${group(text.slice(0, cut), grouping)}.${text.slice(cut)}`;
  const sign = value < 0 ? '−' : showPlus && value > 0 ? '+' : '';
  return `${sign}${symbol}${digits === 'bangla' ? toBanglaDigits(amount) : amount}`;
}
