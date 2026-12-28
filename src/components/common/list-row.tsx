import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { MIN_TARGET, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';

type Props = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  selected?: boolean;
  chevron?: boolean;
};

/** Highlights its background while pressed, because shrinking a wide row looks restless. */
export function ListRow({ title, subtitle, leading, trailing, onPress, selected, chevron = false }: Props) {
  const { colors } = useTheme();
  const box = {
    minHeight: MIN_TARGET + space.s,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.s,
    paddingHorizontal: space.s,
    marginHorizontal: -space.s,
    borderRadius: radius.control,
    overflow: 'hidden',
  } as const;
  const content = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        <Text weight={500} numberOfLines={2}>
          {title}
        </Text>
        {!!subtitle && (
          <Text variant="caption" color="textSecondary" numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {trailing}
      {selected && <Icon name="check" size={20} color="primary" />}
      {chevron && <Icon name="next" size={20} color="textSecondary" />}
    </>
  );
  // A row that does nothing is content, not a disabled button.
  if (!onPress) return <View style={[box, selected && { backgroundColor: colors.primarySoft }]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      android_ripple={{ color: colors.primarySoft }}
      style={({ pressed }) => [box, { backgroundColor: pressed || selected ? colors.primarySoft : 'transparent' }]}>
      {content}
    </Pressable>
  );
}
