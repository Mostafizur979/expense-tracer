import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ICON_PATHS } from '@/constants/icon-paths';
import type { IconName } from '@/constants/icons';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { name: IconName; size?: number; color?: ColorName; /** A raw color, for user-chosen ones. */ tint?: string };

/** Decorative. The control around it carries the label for screen readers. */
export function Icon({ name, size = 24, color = 'text', tint }: Props) {
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, flexShrink: 0 }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={ICON_PATHS[name]} fill={tint ?? colors[color]} />
      </Svg>
    </View>
  );
}
