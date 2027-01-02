import { View } from 'react-native';

import type { IconName } from '@/constants/icons';
import { useDigits } from '@/i18n';
import { MIN_TARGET, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';
import { Touchable } from './touchable';

type Props = { icon: IconName; count: number; label: string; onPress: () => void; };

/** A header icon with a small number for what waits behind it. */
export function CountedIcon({ icon, count, label, onPress }: Props) {
  const digits = useDigits();
  const { colors } = useTheme();
  return (
    <Touchable
      scaleTo={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ position: 'absolute', width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.onHero }} />
      <Icon name={icon} color="heroInk" />
      {count > 0 && (
        <View
          style={{
            position: 'absolute', top: 0, right: 0, minWidth: 20, height: 20, paddingHorizontal: 4,
            borderRadius: radius.pill, backgroundColor: colors.hero, borderWidth: 1.5, borderColor: colors.onHero, alignItems: 'center', justifyContent: 'center',
          }}>
          <Text variant="caption" weight={700} color="onHero">
            {digits(count > 99 ? '99+' : String(count))}
          </Text>
        </View>
      )}
    </Touchable>
  );
}
