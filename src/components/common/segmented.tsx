import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { MIN_TARGET, motion, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Text } from './text';

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

const INSET = 4;

/** Two to four equal choices. The highlight slides to the chosen one. */
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const { colors, scheme } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const part = Math.max(0, (width - INSET * 2) / options.length);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(index * part, { duration: motion.standard }) }] }));
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', padding: INSET, borderRadius: radius.control, backgroundColor: colors.primarySoft }}>
      <Animated.View
        style={[
          { position: 'absolute', top: INSET, bottom: INSET, left: INSET, width: part, borderRadius: radius.control - INSET, backgroundColor: colors.surface },
          scheme === 'light' && { boxShadow: '0 1px 3px rgba(17, 24, 39, 0.14)' },
          thumb,
        ]}
      />
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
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
  );
}
