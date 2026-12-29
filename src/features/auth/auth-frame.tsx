import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Colored top with the logo, white card with the form. */
export function AuthFrame({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.hero }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.xxl }}>
      <View style={{ alignItems: 'center', gap: space.s, padding: space.xl }}>
        <View style={{ padding: space.l, borderRadius: radius.pill, backgroundColor: colors.onHero }}>
          <Icon name="wallet" size={40} color="hero" />
        </View>
        <Text variant="title" color="onHero" align="center" accessibilityRole="header">
          {title}
        </Text>
        <Text color="onHero" align="center">
          {body}
        </Text>
      </View>
      <View
        style={{
          flexGrow: 1,
          backgroundColor: colors.background,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          padding: space.xl,
          paddingBottom: insets.bottom + space.xl,
        }}>
        <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', gap: space.l }}>{children}</View>
      </View>
    </ScrollView>
  );
}
