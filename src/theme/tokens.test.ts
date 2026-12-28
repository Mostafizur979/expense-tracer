import { colorsFor, PALETTE_NAMES } from './tokens';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe.each(PALETTE_NAMES.flatMap((p) => [[p, 'light'] as const, [p, 'dark'] as const]))('%s %s', (palette, scheme) => {
  const c = colorsFor(scheme, palette);
  const textPairs: [string, string][] = [
    [c.onPrimary, c.primary],
    [c.onHero, c.hero],
    ...[c.text, c.textSecondary, c.primary, c.income, c.expense, c.warning, c.loan].flatMap(
      (color): [string, string][] => [[color, c.background], [color, c.surface]]
    ),
  ];
  test('text reaches 4.5:1 and control borders 3:1', () => {
    for (const [front, back] of textPairs) expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.border, c.surface)).toBeGreaterThanOrEqual(3);
  });
});
