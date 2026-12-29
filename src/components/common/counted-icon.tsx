import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { IconName } from '@/constants/icons';
import { useDigits } from '@/i18n';
import { MIN_TARGET, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';
import { Touchable } from './touchable';

type Props = { icon: IconName; count: number; label: string; onPress: () => void; /** Wraps the icon, for example to turn it. */ wrap?: (icon: ReactNode) => ReactNode };

/** A header icon with a small number for what waits behind it. */
export function CountedIcon({ icon, count, label, onPress, wrap = (x) => x }: Props) {
  const digits = useDigits();
  const { colors } = useTheme();
  return (
    <Touchable
      scaleTo={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' }}>
      {wrap(<Icon name={icon} color="onHero" />)}
      {count > 0 && (
        <View
          style={{
            position: 'absolute', top: 4, right: 2, minWidth: 20, height: 20, paddingHorizontal: 4,
            borderRadius: radius.pill, backgroundColor: colors.onHero, alignItems: 'center', justifyContent: 'center',
          }}>
          <Text variant="caption" weight={700} color="hero">
            {digits(count > 99 ? '99+' : String(count))}
          </Text>
        </View>
      )}
    </Touchable>
  );
}
