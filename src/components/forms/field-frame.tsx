import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { IconName } from '@/constants/icons';
import { MIN_TARGET, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { label: string; value: string; icon: IconName; onPress: () => void; error?: string; empty?: boolean; leading?: ReactNode };

/** Looks like a text field and opens a picker. */
export function PickerButton({ label, value, icon, onPress, error, empty, leading }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <Touchable
        scaleTo={0.985}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint={error}
        style={{
          minHeight: MIN_TARGET,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s,
          paddingHorizontal: space.m,
          paddingVertical: space.s,
          borderRadius: radius.control,
          borderWidth: error ? 2 : 1,
          borderColor: error ? colors.danger : colors.border,
          backgroundColor: colors.surface,
        }}>
        {leading}
        <Text color={empty ? 'textSecondary' : 'text'} style={{ flex: 1 }} numberOfLines={1}>
          {value}
        </Text>
        <Icon name={icon} size={20} color="textSecondary" />
      </Touchable>
      <FieldError text={error} />
    </View>
  );
}

export function FieldError({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}
