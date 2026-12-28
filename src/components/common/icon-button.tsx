import type { IconName } from '@/constants/icons';
import { type ColorName, MIN_TARGET, radius } from '@/theme/tokens';

import { Icon } from './icon';
import { Touchable } from './touchable';

type Props = { icon: IconName; label: string; onPress: () => void; color?: ColorName; disabled?: boolean };

export function IconButton({ icon, label, onPress, color, disabled }: Props) {
  return (
    <Touchable
      scaleTo={0.85}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: MIN_TARGET, height: MIN_TARGET, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} color={color} />
    </Touchable>
  );
}
