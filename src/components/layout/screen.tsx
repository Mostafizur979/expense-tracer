import { router } from 'expo-router';
import { Children, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/common/icon-button';
import { Reveal } from '@/components/common/reveal';
import { Text } from '@/components/common/text';
import { useT } from '@/i18n';
import { MAX_CONTENT_WIDTH, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = {
  children: ReactNode;
  /** Plain title in the colored bar. */
  title?: string;
  /** Custom content for the colored bar. */
  hero?: ReactNode;
  /** Button at the end of the bar. */
  action?: ReactNode;
  /** How this screen is left: a back arrow, or a cross on forms. */
  leave?: 'back' | 'close';
  /** Off for screens that bring their own list. */
  scroll?: boolean;
  /** Stays visible below the content, such as a save button. */
  footer?: ReactNode;
};

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Colored bar on top, content below on the neutral background. */
export function Screen({ children, title, hero, action, leave, scroll = true, footer }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const column = { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' } as const;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ backgroundColor: colors.hero, paddingTop: insets.top }}>
        <View
          style={[
            column,
            { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingVertical: hero ? space.l : space.s, paddingRight: space.s },
            { paddingLeft: leave ? space.xs : space.l },
          ]}>
          {leave && (
            <IconButton icon={leave} label={t(leave === 'back' ? 'common.back' : 'common.close')} color="onHero" onPress={goBack} />
          )}
          <View style={{ flex: 1 }}>
            {hero ?? (
              <Text variant="title" color="onHero" accessibilityRole="header">
                {title}
              </Text>
            )}
          </View>
          {action}
        </View>
      </View>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[column, { padding: space.l, gap: space.m, paddingBottom: (footer ? 0 : insets.bottom) + space.xl }]}>
          {Children.toArray(children).map((child, i) => (
            <Reveal key={typeof child === 'object' && 'key' in child ? child.key : i} index={i}>
              {child}
            </Reveal>
          ))}
        </ScrollView>
      ) : (
        <View style={[column, { flex: 1 }]}>{children}</View>
      )}
      {footer && (
        <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <View style={[column, { padding: space.l, paddingBottom: insets.bottom + space.m, gap: space.s }]}>{footer}</View>
        </View>
      )}
    </View>
  );
}
