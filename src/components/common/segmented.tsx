import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useSlider } from '@/hooks/use-slider';
import { MIN_TARGET, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Text } from './text';

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

const INSET = 4;

/** Two to four equal choices. Tap one, or drag and flick the highlight. */
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const { colors, scheme } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const part = Math.max(0, (width - INSET * 2) / options.length);
  const { gesture, position, pressed, tap } = useSlider({ count: options.length, index, part, onChange: (to) => onChange(options[to].value) });
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() * part }, { scale: 1 - 0.04 * pressed.get() }] }));
  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ flexDirection: 'row', padding: INSET, borderRadius: radius.control, backgroundColor: colors.primarySoft }}>
        <Animated.View
          style={[
            { position: 'absolute', top: INSET, bottom: INSET, left: INSET, width: part, borderRadius: radius.control - INSET / 2, backgroundColor: colors.surface },
            scheme === 'light' && { boxShadow: '0 1px 3px rgba(17, 24, 39, 0.14)' },
            thumb,
          ]}
        />
        {options.map((o) => (
          <Pressable
            key={o.value}
            onPress={() => tap(() => onChange(o.value))}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: o.value === value }}
            style={{ flex: 1, minHeight: MIN_TARGET - INSET, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="label" weight={600} align="center" color={o.value === value ? 'primary' : 'textSecondary'}>
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </GestureDetector>
  );
}
