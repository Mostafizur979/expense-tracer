import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Gray rows in place of a list. Waits a moment first, because local data usually arrives sooner. */
export function SkeletonRows({ count = 4 }: { count?: number }) {
  const { colors } = useTheme();
  const [late, setLate] = useState(false);
  const pulse = useSharedValue(1);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 200);
    pulse.set(withRepeat(withTiming(0.45, { duration: 700 }), -1, true));
    return () => clearTimeout(timer);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  if (!late) return null;
  const block = { backgroundColor: colors.divider, borderRadius: radius.pill } as const;
  return (
    <Animated.View entering={FadeIn} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ gap: space.l, paddingVertical: space.s }, style]}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <View style={[block, { width: 44, height: 44 }]} />
            <View style={{ flex: 1, gap: space.s }}>
              <View style={[block, { height: 12, width: '55%' }]} />
              <View style={[block, { height: 10, width: '35%' }]} />
            </View>
            <View style={[block, { height: 12, width: 64 }]} />
          </View>
        ))}
      </Animated.View>
    </Animated.View>
  );
}
