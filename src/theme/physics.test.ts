import { landing, project, rubberBand } from './physics';

test('a flick lands further than a slow release, in its own direction', () => {
  expect(project(0)).toBe(0);
  expect(project(1000)).toBeCloseTo(99);
  expect(landing(1.2, 0, 5)).toBe(1);
  expect(landing(1.2, 10, 5)).toBe(2);
  expect(landing(1.2, -10, 5)).toBe(0);
});

test('a landing never leaves the steps', () => {
  expect(landing(3, 500, 5)).toBe(4);
  expect(landing(1, -500, 5)).toBe(0);
});

test('rubber banding is exact inside, resists outside and stays within reach', () => {
  expect(rubberBand(2, 0, 4, 1)).toBe(2);
  const near = rubberBand(5, 0, 4, 1) - 4;
  const far = rubberBand(50, 0, 4, 1) - 4;
  expect(near).toBeGreaterThan(0);
  expect(near).toBeLessThan(1);
  expect(far).toBeGreaterThan(near);
  expect(far).toBeLessThan(1);
  expect(rubberBand(-1, 0, 4, 1)).toBeCloseTo(-near);
});
