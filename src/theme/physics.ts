/** How far a flick still travels after the finger lets go, in the unit of the velocity. Same curve as a fast scroll view. */
export function project(velocity: number): number {
  'worklet';
  return (velocity / 1000) * (0.99 / (1 - 0.99));
}

/** Follows the finger inside the range. Outside it resists more and more, and never gets `reach` away. */
export function rubberBand(value: number, min: number, max: number, reach: number): number {
  'worklet';
  const edge = Math.min(max, Math.max(min, value));
  const over = value - edge;
  return edge + Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / reach + 1)) * reach;
}

/** The step, from 0 to `count` - 1, where a drag ends once its speed is counted in. */
export function landing(position: number, velocity: number, count: number): number {
  'worklet';
  return Math.min(count - 1, Math.max(0, Math.round(position + project(velocity))));
}
