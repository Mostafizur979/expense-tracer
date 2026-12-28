import { useEffect, useState } from 'react';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from '@/theme/tokens';

/** Keeps something mounted until its closing animation has finished. `progress` runs from 0 (closed) to 1 (open). */
export function usePresence(visible: boolean) {
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      withTiming(
        visible ? 1 : 0,
        { duration: visible ? motion.standard : motion.quick, easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad) },
        (finished) => {
          'worklet';
          if (finished && !visible) scheduleOnRN(setMounted, false);
        }
      )
    );
  }, [visible, progress]);
  return { mounted, progress };
}
