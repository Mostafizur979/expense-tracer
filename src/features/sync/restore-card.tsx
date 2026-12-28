import { ActivityIndicator, View } from 'react-native';

import { Card } from '@/components/common/card';
import { Text } from '@/components/common/text';
import { useDigits, useT } from '@/i18n';
import { useSync } from '@/store/sync';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** While a new device is filled for the first time. */
export function RestoreCard() {
  const t = useT();
  const digits = useDigits();
  const { colors } = useTheme();
  const count = useSync((s) => s.restoring) ?? 0;
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <ActivityIndicator color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text weight={600}>{t('sync.restoring')}</Text>
        <Text variant="caption" color="textSecondary">
          {digits(t('sync.restored', { count }))}
        </Text>
      </View>
    </Card>
  );
}
