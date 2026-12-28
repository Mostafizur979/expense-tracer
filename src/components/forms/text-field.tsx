import { useState } from 'react';
import { TextInput, type TextInputProps, View } from 'react-native';

import { Text } from '@/components/common/text';
import { usePreferences } from '@/store/preferences';
import { fontStyle } from '@/theme/fonts';
import { MIN_TARGET, radius, space, TEXT_STYLES } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type TextFieldProps = Omit<TextInputProps, 'style'> & { label: string; error?: string; large?: boolean };

export function TextField({ label, error, large = false, onFocus, onBlur, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const font = usePreferences((s) => s.font);
  const scale = usePreferences((s) => s.fontScale);
  const [focused, setFocused] = useState(false);
  const text = TEXT_STYLES[large ? 'display' : 'body'];
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={colors.textSecondary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          {
            minHeight: MIN_TARGET,
            borderRadius: radius.control,
            borderWidth: focused || error ? 2 : 1,
            borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
            backgroundColor: colors.surface,
            color: colors.text,
            fontSize: text.size * scale,
            paddingHorizontal: space.m,
            paddingVertical: space.s,
          },
          fontStyle(font, text.weight),
        ]}
      />
      {error && (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}
