import { useEffect, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { landing, rubberBand } from '@/theme/physics';
import { motion } from '@/theme/tokens';

type Options = { count: number; index: number; /** Distance between two steps. */ part: number; onChange: (index: number) => void };

/**
 * A thumb that moves between steps by tap or by drag. A flick carries it on, and the ends resist.
 * `position` runs from 0 to `count` - 1. After a drag it always returns to `index`, so a refused change slides back.
 * Taps on the steps go through `tap`.
 */
export function useSlider({ count, index, part, onChange }: Options) {
  const position = useSharedValue(index);
  const pressed = useSharedValue(0);
  const start = useSharedValue(0);
  const speed = useSharedValue(0);
  const [releases, setReleases] = useState(0);
  useEffect(() => {
    position.set(withSpring(index, { ...motion.spring, velocity: speed.get() }));
    speed.set(0);
  }, [index, releases, position, speed]);

  // A browser also reports the end of a drag as a tap on the step where it began, which would undo it.
  const dropped = useRef(false);
  const tap = (action: () => void) => {
    if (!dropped.current) action();
  };
  const release = (to: number) => {
    dropped.current = true;
    setTimeout(() => (dropped.current = false), 300);
    if (to !== index) onChange(to);
    setReleases((n) => n + 1);
  };
  const gesture = usePanGesture({
    enabled: part > 0,
    activeOffsetX: [-8, 8],
    failOffsetY: [-12, 12],
    onActivate: (event) => {
      'worklet';
      start.set(position.get() - event.translationX / part);
      pressed.set(withTiming(1, { duration: motion.quick }));
    },
    onUpdate: (event) => {
      'worklet';
      position.set(rubberBand(start.get() + event.translationX / part, 0, count - 1, 1));
    },
    onDeactivate: (event) => {
      'worklet';
      const velocity = event.velocityX / part;
      speed.set(velocity);
      pressed.set(withTiming(0, { duration: motion.quick }));
      scheduleOnRN(release, landing(position.get(), velocity, count));
    },
  });
  return { gesture, position, pressed, tap };
}
