import { assert, integer, property } from 'fast-check';

import { contrast, hexToHsv, hsvToHex, parseHex, textOn } from './color';

const color = integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0').toUpperCase()}`);

test('a color survives the way through the picker', () => {
  assert(property(color, (hex) => hsvToHex(hexToHsv(hex)) === hex));
});

test.each([
  ['#ff0000', { h: 0, s: 1, v: 1 }],
  ['#00ff00', { h: 120, s: 1, v: 1 }],
  ['#0000ff', { h: 240, s: 1, v: 1 }],
  ['#ffffff', { h: 0, s: 0, v: 1 }],
  ['#000000', { h: 0, s: 0, v: 0 }],
])('%s has the right place in the picker', (hex, place) => expect(hexToHsv(hex)).toEqual(place));

test('typed colors are read with or without #', () => {
  expect(parseHex(' ff8800 ')).toBe('#FF8800');
  expect(parseHex('#Ff8800')).toBe('#FF8800');
  for (const wrong of ['', '#fff', 'ff88001', 'gg8800', '##ff880']) expect(parseHex(wrong)).toBeNull();
});

test('text on any color is readable', () => {
  assert(property(color, (hex) => contrast(textOn(hex), hex) >= 4.5));
});
