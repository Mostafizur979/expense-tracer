import { NativeTabs } from 'expo-router/native-tabs';

import { ICONS } from '@/constants/icons';
import { TABS } from '@/constants/tabs';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/use-theme';

export default function TabsLayout() {
  const t = useT();
  const { colors } = useTheme();
  return (
    <NativeTabs
      backgroundColor={colors.surface}
      tintColor={colors.primary}
      indicatorColor={colors.primarySoft}
      iconColor={{ default: colors.textSecondary, selected: colors.primary }}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: colors.primary } }}
      labelVisibilityMode="labeled">
      {TABS.map(({ name, key }) => (
        <NativeTabs.Trigger key={name} name={name}>
          <NativeTabs.Trigger.Icon sf={ICONS[key].ios} md={ICONS[key].android} />
          <NativeTabs.Trigger.Label>{t(`tabs.${key}`)}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
