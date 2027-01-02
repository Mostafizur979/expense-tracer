import { type ReactNode, useEffect } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { project, rubberBand } from '@/theme/physics';
import { MAX_CONTENT_WIDTH, motion, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { IconButton } from './icon-button';
import { Text } from './text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = { visible: boolean; title: string; onClose: () => void; children: ReactNode };

/** How far up a sheet can be pulled. */
const STRETCH = 80;
/** A release that would end below this part of the screen closes the sheet. */
const CLOSE_AT = 0.2;

/** Slides up from the bottom while the background fades. Its top can be dragged or flicked down to close it. */
export function Sheet({ visible, title, onClose, children }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { mounted, progress } = usePresence(visible);
  const shade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const drag = useSharedValue(0);
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);
  const gesture = usePanGesture({
    activeOffsetY: [-6, 6],
    onUpdate: (event) => {
      'worklet';
      drag.set(rubberBand(event.translationY, 0, height, STRETCH));
    },
    onDeactivate: (event) => {
      'worklet';
      if (!event.canceled && drag.get() + project(event.velocityY) > height * CLOSE_AT) scheduleOnRN(onClose);
      else drag.set(withSpring(0, { ...motion.spring, velocity: event.velocityY }));
    },
  });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() + (1 - progress.get()) * height * 0.6 }], opacity: 0.4 + 0.6 * progress.get() }));
  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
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
          {/* Keeps the bottom covered while the sheet is pulled up. */}
          <View style={{ position: 'absolute', bottom: 2 - STRETCH, left: 0, right: 0, height: STRETCH, backgroundColor: colors.surface }} />
          <GestureDetector gesture={gesture}>
            <View>
              <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: space.s, backgroundColor: colors.divider }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, paddingRight: space.xs }}>
                <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
                  {title}
                </Text>
                <IconButton icon="close" label={t('common.close')} onPress={onClose} />
              </View>
            </View>
          </GestureDetector>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: space.l, paddingTop: space.s, paddingBottom: insets.bottom + space.l, gap: space.m }}>
            {children}
          </ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
