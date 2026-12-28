import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { MAX_CONTENT_WIDTH, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { IconButton } from './icon-button';
import { Text } from './text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

/** Slides up from the bottom while the background fades. */
export function Sheet({ visible, title, onClose, children }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { mounted, progress } = usePresence(visible);
  const shade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * height * 0.6 }], opacity: 0.4 + 0.6 * progress.get() }));
  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <AnimatedPressable
          onPress={onClose}
          accessibilityLabel={t('common.close')}
          accessibilityRole="button"
          style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)' }, shade]}
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              maxHeight: '85%',
              width: '100%',
              maxWidth: MAX_CONTENT_WIDTH,
              alignSelf: 'center',
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.sheet,
              borderTopRightRadius: radius.sheet,
            },
            panel,
          ]}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: space.s, backgroundColor: colors.divider }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, paddingRight: space.xs }}>
            <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </Text>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: space.l, paddingTop: space.s, paddingBottom: insets.bottom + space.l, gap: space.m }}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
