import type { ReactNode } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { motion, space } from '@/theme/tokens';

/** Fades content in as it appears. Neighbors follow each other closely. */
export function Reveal({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(motion.standard).delay(Math.min(index, 6) * motion.stagger)}
      // A child may itself be several cards.
      style={{ gap: space.m }}>
      {children}
    </Animated.View>
  );
}
