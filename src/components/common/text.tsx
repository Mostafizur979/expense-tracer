import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { usePreferences } from '@/store/preferences';
import { fontStyle } from '@/theme/fonts';
import { type ColorName, TEXT_STYLES, type TextStyleName, type Weight } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type TextProps = NativeTextProps & {
  variant?: TextStyleName;
  color?: ColorName;
  weight?: Weight;
  align?: 'left' | 'center' | 'right';
};

export function Text({ variant = 'body', color = 'text', weight, align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const font = usePreferences((s) => s.font);
  const scale = usePreferences((s) => s.fontScale);
  const base = TEXT_STYLES[variant];
  return (
    <NativeText
      {...rest}
      style={[
        { color: colors[color], fontSize: base.size * scale, lineHeight: base.line * scale, textAlign: align },
        fontStyle(font, weight ?? base.weight),
        style,
      ]}
    />
  );
}
