import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { type ColorName, motion, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { /** From 0 to 1. */ value: number; color?: ColorName; label: string };

export function ProgressBar({ value, color = 'primary', label }: Props) {
  const { colors } = useTheme();
  const filled = useSharedValue(0);
  const share = Math.min(1, Math.max(0, value));
  useEffect(() => {
    filled.set(withTiming(share, { duration: motion.standard * 2 }));
  }, [filled, share]);
  const bar = useAnimatedStyle(() => ({ width: `${filled.get() * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.divider, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: colors[color] }, bar]} />
    </View>
  );
}
