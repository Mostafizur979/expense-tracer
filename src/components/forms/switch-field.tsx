import { Switch, View } from 'react-native';

import { Text } from '@/components/common/text';
import { MIN_TARGET, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void };

export function SwitchField({ label, hint, value, onChange }: Props) {
  const { colors } = useTheme();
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
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        accessibilityHint={hint}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}
