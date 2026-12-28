import * as fc from 'fast-check';

import { formatMoney, MAX_MINOR, minor, parseAmount, shortAmount, toBanglaDigits } from './money';

const value = (text: string) => {
  const result = parseAmount(text);
  return result.ok ? result.value : result.error;
};

test.each([
  ['1', 100],
  ['1234.5', 123450],
  ['1,234.50', 123450],
  ['12,34,567.05', 123456705],
  ['0.01', 1],
  ['.5', 50],
  ['7.', 700],
  ['  25  ', 2500],
  ['১২৫.৫০', 12550],
  ['1.15', 115],
  ['4.35', 435],
  ['100000000000', MAX_MINOR],
])('parses %s', (text, expected) => expect(value(text)).toBe(expected));

test.each([
  ['', 'empty'],
  ['   ', 'empty'],
  ['.', 'invalid'],
  ['0', 'zero'],
  ['0.00', 'zero'],
  ['-5', 'invalid'],
  ['1.234', 'invalid'],
  ['1.2.3', 'invalid'],
  ['1e5', 'invalid'],
  ['abc', 'invalid'],
  ['100000000000.01', 'too_large'],
  ['9'.repeat(40), 'too_large'],
])('rejects %p as %s', (text, error) => expect(value(text)).toBe(error));

test.each([
  [0, '৳0.00'],
  [5, '৳0.05'],
  [99999, '৳999.99'],
  [100000, '৳1,000.00'],
  [123456750, '৳12,34,567.50'],
  [-25000, '−৳250.00'],
])('formats %d', (amount, expected) => expect(formatMoney(minor(amount))).toBe(expected));

test('formats western grouping, Bangla digits and a plus sign', () => {
  expect(formatMoney(minor(123456750), { currency: 'USD' })).toBe('$1,234,567.50');
  expect(formatMoney(minor(123450), { digits: 'bangla' })).toBe('৳১,২৩৪.৫০');
  expect(formatMoney(minor(100), { showPlus: true })).toBe('+৳1.00');
});

test('formatting and parsing back returns the same amount', () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: MAX_MINOR }), (n) => {
      const text = formatMoney(minor(n)).slice(1);
      expect(value(text)).toBe(n);
      expect(value(toBanglaDigits(text))).toBe(n);
    })
  );
});

test('refuses fractions of a minor unit', () => expect(() => minor(1.5)).toThrow(RangeError));

test('short amounts for chart axes', () => {
  expect([0, 950, 1500, 250_000, 12_500_000, -2000].map((n) => shortAmount(n))).toEqual(['0', '950', '1.5K', '2.5L', '1.3Cr', '−2K']);
  expect(shortAmount(2_500_000, { currency: 'USD' })).toBe('2.5M');
  expect(shortAmount(250_000, { digits: 'bangla' })).toBe('২.৫ লাখ');
});
