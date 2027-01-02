import { BlurTargetView } from 'expo-blur';
import { router } from 'expo-router';
import { Children, type ComponentRef, type ReactNode, useContext, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EdgeBlur } from '@/components/common/edge-blur';
import { IconButton } from '@/components/common/icon-button';
import { Reveal } from '@/components/common/reveal';
import { Text } from '@/components/common/text';
import { useT } from '@/i18n';
import { MAX_CONTENT_WIDTH, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { HeaderSearch, type Search } from './header-search';
import { TabBarSpace } from './tab-bar';

type Props = {
  children: ReactNode;
  /** Plain title in the colored bar. */
  title?: string;
  /** Drawing under the bar. The content then lies on it as a sheet with round corners. */
  art?: ReactNode;
  /** Custom content for the colored bar. */
  hero?: ReactNode;
  /** Button at the end of the bar. */
  action?: ReactNode;
  /** Adds a search icon that opens over the bar. */
  search?: Search;
  /** How this screen is left: a back arrow, or a cross on forms. */
  leave?: 'back' | 'close';
  /** Off for screens that bring their own list, which then takes `useListPadding`. */
  scroll?: boolean;
  /** Stays visible below the content, such as a save button. */
  footer?: ReactNode;
};

const SHEET = 28;

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Content passes under the tabs, and at rest ends clear of them. */
export function useListPadding() {
  const tabs = useContext(TabBarSpace);
  const insets = useSafeAreaInsets();
  return { paddingTop: space.l, paddingBottom: (tabs || insets.bottom) + space.xl };
}

/** Flat colored bar on top, content below. */
export function Screen({ children, title, art, hero, action, search, leave, scroll = true, footer }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabs = useContext(TabBarSpace);
  const padding = useListPadding();
  const content = useRef<ComponentRef<typeof View>>(null);
  const top = art ? SHEET : 0;
  const column = { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' } as const;
  return (
    <View style={{ flex: 1, backgroundColor: colors.hero }}>
      <View style={{ paddingTop: insets.top }}>
        <View
          style={[
            column,
            { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 56, paddingVertical: hero ? space.m : space.xs, paddingRight: space.s },
            { paddingLeft: leave ? space.xs : space.l },
          ]}>
          {leave && (
            <IconButton icon={leave} label={t(leave === 'back' ? 'common.back' : 'common.close')} color="onHero" onPress={goBack} />
          )}
          <View style={{ flex: 1 }}>
            {hero ?? (
              <Text variant="heading" color="onHero" accessibilityRole="header">
                {title}
              </Text>
            )}
          </View>
          {search && <HeaderSearch {...search} />}
          {action}
        </View>
      </View>
      {art}
      <View style={{ flex: 1, backgroundColor: colors.background, borderTopLeftRadius: top, borderTopRightRadius: top, overflow: 'hidden' }}>
        <BlurTargetView ref={content} style={{ flex: 1 }}>
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              contentContainerStyle={[column, { paddingHorizontal: space.l, gap: space.m }, padding, !!art && { paddingTop: space.xl }, !!footer && { paddingBottom: space.xl }]}>
              {Children.toArray(children).map((child, i) => (
                <Reveal key={typeof child === 'object' && 'key' in child ? child.key : i} index={i}>
                  {child}
                </Reveal>
              ))}
            </ScrollView>
          ) : (
            <View style={[column, { flex: 1 }]}>{children}</View>
          )}
        </BlurTargetView>
        {art && <EdgeBlur edge="top" height={space.xl} target={content} />}
        {!footer && <EdgeBlur edge="bottom" height={(tabs || insets.bottom) + space.l} target={content} />}
      </View>
      {footer && (
        <View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.divider }}>
          <View style={[column, { padding: space.l, paddingBottom: insets.bottom + space.m, gap: space.s }]}>{footer}</View>
        </View>
      )}
    </View>
  );
}
