import { assert, integer, property } from 'fast-check';

import { contrast, mix } from './color';
import { type Colors, colorsFor, PALETTE_NAMES, type Scheme } from './tokens';

/** Text and background together, and how far apart they have to be. */
const pairs = (c: Colors): [string, string, string][] => [
  ['on primary', c.onPrimary, c.primary],
  ['button', c.onFill, c.fill],
  ['header', c.onHero, c.hero],
  ...[c.text, c.textSecondary, c.primary, c.income, c.expense, c.warning, c.loan].flatMap((color): [string, string, string][] => [
    ['on background', color, c.background],
    ['on surface', color, c.surface],
  ]),
];

describe.each(PALETTE_NAMES.flatMap((p) => [[p, 'light'] as const, [p, 'dark'] as const]))('%s %s', (palette, scheme) => {
  test('text reaches 4.5:1 and control borders 3:1', () => {
    const c = colorsFor(scheme, palette);
    for (const [, front, back] of pairs(c)) expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.border, c.surface)).toBeGreaterThanOrEqual(3);
  });
});

test.each(['light', 'dark'] as Scheme[])('any custom color stays readable in %s', (scheme) => {
  const color = integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0').toUpperCase()}`);
  assert(
    property(color, (custom) => {
      const c = colorsFor(scheme, 'custom', custom);
      const tinted = mix(c.surface, c.primary, scheme === 'light' ? 0x1a / 255 : 0x29 / 255);
      expect(c.hero).toBe(custom);
      for (const [, front, back] of [...pairs(c), ['on tint', c.primary, tinted]]) expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5);
    }),
    { numRuns: 500, examples: [['#000000'], ['#FFFFFF'], ['#FFFF00'], ['#0000FF'], ['#808080']] }
  );
});

test('a readable custom color is used exactly as chosen', () => {
  expect(colorsFor('light', 'custom', '#8B0000').primary).toBe('#8B0000');
  expect(colorsFor('light', 'custom', '#FF7A00')).toMatchObject({ fill: '#FF7A00', onFill: '#000000' });
  expect(colorsFor('light', 'custom', '#FFFF00').fill).toBe('#FFFF00');
  // White buttons would vanish on a white card.
  expect(colorsFor('light', 'custom', '#FFFFFF').fill).not.toBe('#FFFFFF');
});
