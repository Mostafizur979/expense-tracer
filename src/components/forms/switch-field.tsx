import { Pressable, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';

import { Text } from '@/components/common/text';
import { useSlider } from '@/hooks/use-slider';
import { MIN_TARGET, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void };

const WIDTH = 54;
const KNOB = 26;
const INSET = 3;
const TRAVEL = WIDTH - KNOB - INSET * 2;

export function SwitchField({ label, hint, value, onChange }: Props) {
  const { colors } = useTheme();
  const { gesture, position, pressed, tap } = useSlider({ count: 2, index: value ? 1 : 0, part: TRAVEL, onChange: (to) => onChange(to === 1) });
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(position.get(), [0, 1], [colors.border, colors.primary]) }));
  const knob = useAnimatedStyle(() => {
    // Round at both ends. In between, and under the finger, it stretches along its way and gets flatter.
    const way = Math.min(1, Math.max(0, position.get()));
    const squash = Math.max(4 * way * (1 - way), 0.5 * pressed.get());
    return { transform: [{ translateX: position.get() * TRAVEL }, { scaleX: 1 + 0.3 * squash }, { scaleY: 1 - 0.18 * squash }] };
  });
  return (
    <View style={{ minHeight: MIN_TARGET, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <View style={{ flex: 1 }}>
        <Text weight={500}>{label}</Text>
        {hint && (
          <Text variant="caption" color="textSecondary">
            {hint}
          </Text>
        )}
      </View>
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <Pressable
          onPress={() => tap(() => onChange(!value))}
          accessibilityRole="switch"
          accessibilityLabel={label}
          accessibilityHint={hint}
          accessibilityState={{ checked: value }}
          style={{ height: MIN_TARGET, justifyContent: 'center' }}>
          <Animated.View style={[{ width: WIDTH, height: KNOB + INSET * 2, padding: INSET, borderRadius: radius.pill, overflow: 'hidden' }, track]}>
            <Animated.View style={[{ width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: colors.onPrimary, boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)' }, knob]} />
          </Animated.View>
        </Pressable>
      </GestureDetector>
    </View>
  );
}
