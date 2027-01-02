import { type ReactNode, useEffect } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { project } from '@/theme/physics';
import { motion, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** The page stays visible beside it, also on tablets. */
const SHARE = 0.8;
const WIDEST = 340;

type Props = { visible: boolean; label: string; onClose: () => void; /** Stays in place above the list. */ header: ReactNode; /** Actions of the rows go through `tap`. */ children: (tap: (action: () => void) => void) => ReactNode };

/** Slides in from the right over part of the page. A tap beside it or a swipe to the right closes it. */
export function Drawer({ visible, label, onClose, header, children }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const width = Math.min(WIDEST, useWindowDimensions().width * SHARE);
  const { mounted, progress } = usePresence(visible);
  const drag = useSharedValue(0);
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);
  // In a browser the end of a swipe also counts as a tap on the row where it began.
  const swiped = useSharedValue(false);
  const tap = (action: () => void) => {
    if (!swiped.get()) action();
  };
  const release = (close: boolean) => {
    swiped.set(true);
    setTimeout(() => swiped.set(false), 300);
    if (close) onClose();
  };
  const gesture = usePanGesture({
    activeOffsetX: 10,
    failOffsetY: [-12, 12],
    onUpdate: (event) => {
      'worklet';
      drag.set(Math.max(0, event.translationX));
    },
    onDeactivate: (event) => {
      'worklet';
      const close = !event.canceled && drag.get() + project(event.velocityX) > width / 2;
      scheduleOnRN(release, close);
      if (!close) drag.set(withSpring(0, { ...motion.spring, velocity: event.velocityX }));
    },
  });
  const shade = useAnimatedStyle(() => ({ opacity: progress.get() * (1 - drag.get() / width) }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(width, drag.get() + (1 - progress.get()) * width) }] }));
  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1, alignItems: 'flex-end', overflow: 'hidden' }}>
        <AnimatedPressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)' }, shade]}
        />
        <GestureDetector gesture={gesture} touchAction="pan-y">
          <Animated.View accessibilityViewIsModal accessibilityLabel={label} style={[{ width, flex: 1, backgroundColor: colors.surface }, panel]}>
            <View style={{ backgroundColor: colors.hero, paddingTop: insets.top }}>{header}</View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: space.l, paddingBottom: insets.bottom + space.l }}>{children(tap)}</ScrollView>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}
