import { Tabs } from 'expo-router';

import { Icon } from '@/components/common/icon';
import { TABS } from '@/constants/tabs';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/use-theme';

/** Browser preview only: native tabs are drawn at the top there and would cover the header. */
export default function TabsLayout() {
  const t = useT();
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.divider, height: 64 },
        tabBarLabelPosition: 'below-icon',
      }}>
      {TABS.map(({ name, key }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(`tabs.${key}`),
            tabBarIcon: ({ focused }) => <Icon name={key} color={focused ? 'primary' : 'textSecondary'} />,
          }}
        />
      ))}
    </Tabs>
  );
}
