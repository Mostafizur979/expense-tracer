import { type Href, router } from 'expo-router';
import { View } from 'react-native';

import { Card } from '@/components/common/card';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { IconName } from '@/constants/icons';
import { type TextKey, useT } from '@/i18n';
import { type EntityColor, entityColor, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const ACTIONS: { icon: IconName; color: EntityColor; label: TextKey; href: Href }[] = [
  { icon: 'income', color: 'green', label: 'action.income', href: '/entry/income' },
  { icon: 'expense', color: 'red', label: 'action.expense', href: '/entry/expense' },
  { icon: 'transfer', color: 'blue', label: 'action.transfer', href: '/entry/transfer' },
  { icon: 'voucher', color: 'purple', label: 'action.voucher', href: '/entry/voucher' },
  { icon: 'loanReceived', color: 'teal', label: 'action.loanReceived', href: '/entry/loan-received' },
  { icon: 'loanProvided', color: 'orange', label: 'action.loanProvided', href: '/entry/loan-provided' },
  { icon: 'wallet', color: 'indigo', label: 'accounts.title', href: '/account' },
  { icon: 'contacts', color: 'pink', label: 'contacts.title', href: '/contact' },
];

/** Four large, plain icons per row. */
export function QuickActions() {
  const t = useT();
  const { scheme } = useTheme();
  return (
    <Card style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.xs, rowGap: space.l }}>
      {ACTIONS.map(({ icon, color, label, href }) => (
        <Touchable
          key={icon}
          scaleTo={0.9}
          onPress={() => router.push(href)}
          accessibilityRole="button"
          accessibilityLabel={t(label)}
          style={{ width: '25%', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xxs }}>
          <View
            style={{
              width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
              backgroundColor: `${entityColor(color, scheme)}17`,
            }}>
            <Icon name={icon} size={28} tint={entityColor(color, scheme)} />
          </View>
          <Text variant="caption" weight={500} align="center" numberOfLines={2}>
            {t(label)}
          </Text>
        </Touchable>
      ))}
    </Card>
  );
}
