import { SymbolView } from 'expo-symbols';

import { type IconName, ICONS } from '@/constants/icons';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { name: IconName; size?: number; color?: ColorName; /** A raw color, for user-chosen ones. */ tint?: string };

/** Decorative. The control around it carries the label for screen readers. */
export function Icon({ name, size = 24, color = 'text', tint }: Props) {
  const { colors } = useTheme();
  return (
    <SymbolView
      name={ICONS[name]}
      size={size}
      tintColor={tint ?? colors[color]}
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
