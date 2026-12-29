import { Pressable, View } from 'react-native';

import { EntityIcon } from '@/components/common/entity-icon';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import type { IconName } from '@/constants/icons';
import { useT } from '@/i18n';
import { ENTITY_COLOR_NAMES, entityColor, MIN_TARGET, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { icons: readonly IconName[]; icon: string; color: string; onIcon: (icon: string) => void; onColor: (color: string) => void };

export function IconColorPicker({ icons, icon, color, onIcon, onColor }: Props) {
  const t = useT();
  const { colors, scheme } = useTheme();
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs } as const;
  return (
    <>
      <View style={{ gap: space.xs }}>
        <Text variant="label" color="textSecondary">
          {t('field.icon')}
        </Text>
        <View style={row} accessibilityRole="radiogroup" accessibilityLabel={t('field.icon')}>
          {icons.map((name) => (
            <Pressable
              key={name}
              onPress={() => onIcon(name)}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: name === icon }}
              style={{ padding: 2, borderRadius: radius.pill, borderWidth: 2, borderColor: name === icon ? colors.primary : 'transparent' }}>
              <EntityIcon icon={name} color={color} />
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ gap: space.xs }}>
        <Text variant="label" color="textSecondary">
          {t('field.color')}
        </Text>
        <View style={row} accessibilityRole="radiogroup" accessibilityLabel={t('field.color')}>
          {ENTITY_COLOR_NAMES.map((name) => (
            <Pressable
              key={name}
              onPress={() => onColor(name)}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: name === color }}
              style={{ width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' }}>
              <View
                style={{
                  width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: entityColor(name, scheme),
                }}>
                {name === color && <Icon name="selected" size={20} color="onPrimary" />}
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </>
  );
}
