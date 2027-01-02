import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { createContext } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { TABS } from '@/constants/tabs';
import { useT } from '@/i18n';
import { MAX_CONTENT_WIDTH, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const HEIGHT = 64;
const FILL = { position: 'absolute', inset: 0 } as const;

/** Height that the bar covers at the bottom of a tab. Zero on screens above the tabs. */
export const TabBarSpace = createContext(0);
export const useTabBarSpace = () => HEIGHT + useSafeAreaInsets().bottom;

/** Full width, with the content showing through blurred. The strip for the phone's own navigation has the header color. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useT();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <View style={{ height: HEIGHT, borderTopWidth: 1, borderTopColor: colors.divider }}>
        {/* On Android the screen already blurs what is behind the bar. */}
        {Platform.OS !== 'android' && <BlurView intensity={40} tint={scheme} style={FILL} />}
        <View style={[FILL, { backgroundColor: `${colors.surface}D9` }]} />
        <View accessibilityRole="tablist" style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' }}>
          {state.routes.map((route, index) => {
            const tab = TABS.find(({ name }) => name === route.name)!;
            const selected = index === state.index;
            const color = selected ? 'primary' : 'textSecondary';
            return (
              <Pressable
                key={route.key}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!selected && !event.defaultPrevented) navigateToTab(route.key);
                }}
                accessibilityRole="tab"
                accessibilityLabel={t(`tabs.${tab.key}`)}
                accessibilityState={{ selected }}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxs }}>
                <Icon name={selected ? tab.key : `${tab.key}Outline`} size={26} color={color} />
                {/* The bar has a fixed height, so its labels grow only a little. */}
                <Text variant="caption" weight={selected ? 600 : 500} color={color} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: 12, lineHeight: 17 }}>
                  {t(`tabs.${tab.key}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ height: insets.bottom, backgroundColor: colors.hero }} />
    </View>
  );
}
