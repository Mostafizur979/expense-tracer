import { ICON_PATHS } from './icon-paths';

/** The outermost points of the outline. Curves here never reach far beyond them. */
function box(path: string) {
  const points = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

test.each(Object.entries(ICON_PATHS))('%s sits in the center of its canvas and fits it', (_, path) => {
  const { left, right, top, bottom } = box(path);
  expect(Math.abs((left + right) / 2 - 12)).toBeLessThan(0.3);
  expect(Math.abs((top + bottom) / 2 - 12)).toBeLessThan(0.3);
  expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
  expect(Math.max(right, bottom)).toBeLessThanOrEqual(24);
});
