import { View } from 'react-native';

import { EntityIcon } from '@/components/common/entity-icon';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { CategoryRow } from '@/database/repositories/ledger-accounts';
import { useName } from '@/i18n';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { FieldError } from './field-frame';

type Props = { label: string; categories: readonly CategoryRow[]; value: string | null; onChange: (id: string) => void; error?: string };

export function CategoryPicker({ label, categories, value, onChange, error }: Props) {
  const { colors } = useTheme();
  const name = useName();
  return (
    <View style={{ gap: space.s }}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s }}>
        {categories.map((c) => {
          const selected = c.id === value;
          return (
            <Touchable
              scaleTo={0.92}
              key={c.id}
              onPress={() => onChange(c.id)}
              accessibilityRole="radio"
              accessibilityLabel={name(c.name)}
              accessibilityState={{ checked: selected }}
              style={{
                width: '25%',
                alignItems: 'center',
                gap: space.xs,
                paddingVertical: space.s,
                borderRadius: radius.control,
                backgroundColor: selected ? colors.primarySoft : 'transparent',
              }}>
              <EntityIcon icon={c.icon} color={c.color} />
              <Text variant="caption" align="center" numberOfLines={2} weight={selected ? 700 : 400} color={selected ? 'primary' : 'text'}>
                {name(c.name)}
              </Text>
            </Touchable>
          );
        })}
      </View>
      <FieldError text={error} />
    </View>
  );
}
