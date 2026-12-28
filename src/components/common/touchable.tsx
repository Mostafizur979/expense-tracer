import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type TouchableProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Size while pressed. Small things shrink more, so the change stays visible. */
  scaleTo?: number;
};

/** Everything that reacts to a tap: it shrinks slightly under the finger and springs back. */
export function Touchable({ scaleTo = 0.97, style, onPressIn, onPressOut, children, ...rest }: TouchableProps) {
  const pressed = useSharedValue(0);
  // The animation sets the opacity, so a faded control has to stay faded.
  const { opacity = 1 } = StyleSheet.flatten(style) ?? {};
  const full = Number(opacity);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scaleTo) * pressed.get() }],
    opacity: full * (1 - 0.12 * pressed.get()),
  }));
  // Without a tap it is plain content. A disabled button is what screen readers would announce otherwise.
  if (!rest.onPress) {
    const { accessibilityLabel, onLayout } = rest;
    return (
      <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} onLayout={onLayout ?? undefined} style={style}>
        {children}
      </View>
    );
  }
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(event) => {
        pressed.set(withTiming(1, { duration: motion.press }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.set(withTiming(0, { duration: motion.quick }));
        onPressOut?.(event);
      }}
      style={[style, animated]}>
      {children}
    </AnimatedPressable>
  );
}
