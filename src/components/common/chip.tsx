import { View } from 'react-native';

import { MIN_TARGET, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Text } from './text';
import { Touchable } from './touchable';

type Props = { label: string; selected: boolean; onPress: () => void; swatch?: string; /** checkbox when several can be chosen. */ role?: 'radio' | 'checkbox' };

/** One choice in a group. Put the group in a View with accessibilityRole="radiogroup". */
export function Chip({ label, selected, onPress, swatch, role = 'radio' }: Props) {
  const { colors } = useTheme();
  return (
    <Touchable
      scaleTo={0.94}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      style={{
        minHeight: MIN_TARGET - 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s,
        paddingHorizontal: space.l,
        borderRadius: radius.control,
        // The border keeps its width, so choosing does not move the neighbors.
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.divider,
        backgroundColor: selected ? colors.primarySoft : colors.surface,
      }}
      hitSlop={3}>
      {swatch && <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: swatch }} />}
      <Text variant="label" color={selected ? 'primary' : 'text'} weight={600}>
        {label}
      </Text>
    </Touchable>
  );
}
