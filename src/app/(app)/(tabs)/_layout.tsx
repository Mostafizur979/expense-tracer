import { Tabs } from 'expo-router';

import { TabBar, TabBarSpace, useTabBarSpace } from '@/components/layout/tab-bar';
import { TABS } from '@/constants/tabs';

export default function TabsLayout() {
  return (
    <TabBarSpace value={useTabBarSpace()}>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
        {TABS.map(({ name }) => (
          <Tabs.Screen key={name} name={name} />
        ))}
      </Tabs>
    </TabBarSpace>
  );
}
