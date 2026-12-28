import { View, type ViewProps } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export function Card({ style, ...rest }: ViewProps) {
  const { colors, scheme } = useTheme();
  return (
    <View
      {...rest}
      style={[
        { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.l },
        scheme === 'light' && { boxShadow: '0 1px 4px rgba(17, 24, 39, 0.08)' },
        style,
      ]}
    />
  );
}
