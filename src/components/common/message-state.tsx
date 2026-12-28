import { View } from 'react-native';

import type { IconName } from '@/constants/icons';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Button } from './button';
import { Icon } from './icon';
import { Text } from './text';

type Props = { icon: IconName; title: string; body?: string; action?: { label: string; onPress: () => void } };

/** Empty, error and not-available states share this layout. */
export function MessageState({ icon, title, body, action }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.s, paddingVertical: space.xl, paddingHorizontal: space.l }}>
      <View style={{ padding: space.l, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}>
        <Icon name={icon} size={28} color="primary" />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {body && (
        <Text variant="label" color="textSecondary" align="center">
          {body}
        </Text>
      )}
      {action && <Button size="small" kind="secondary" label={action.label} onPress={action.onPress} />}
    </View>
  );
}
