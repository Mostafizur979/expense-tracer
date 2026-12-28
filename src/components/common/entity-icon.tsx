import { View } from 'react-native';

import { toIconName } from '@/constants/icons';
import { entityColor, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';

type Props = { icon: string | null | undefined; color: string | null | undefined; size?: number };

/** An account or category icon on its tinted circle. */
export function EntityIcon({ icon, color, size = 44 }: Props) {
  const { scheme } = useTheme();
  const tint = entityColor(color, scheme);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `${tint}1F`,
      }}>
      <Icon name={toIconName(icon)} size={size / 2} tint={tint} />
    </View>
  );
}
