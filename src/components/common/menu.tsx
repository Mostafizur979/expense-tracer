import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type Anchor = { x: number; y: number; width: number; height: number };
type Props = { visible: boolean; /** Where the control is in the window. */ anchor: Anchor; label: string; onClose: () => void; children: ReactNode };

const ROOMY = 300;
const TALLEST = 420;

/** A list that grows out of the control that opened it, and shrinks back into it. */
export function Menu({ visible, anchor, label, onClose, children }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { mounted, progress } = usePresence(visible);
  const grow = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.get() * 2), transform: [{ scale: 0.6 + 0.4 * progress.get() }] }));
  if (!mounted) return null;

  const end = anchor.y + anchor.height + space.xs;
  const above = anchor.y - space.xs - insets.top - space.s;
  const below = height - insets.bottom - space.s - end;
  const up = below < ROOMY && above > below;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} style={{ position: 'absolute', inset: 0 }} />
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute', left: anchor.x, width: anchor.width, top: up ? insets.top + space.s : end, height: up ? above : below,
          justifyContent: up ? 'flex-end' : 'flex-start',
        }}>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              maxHeight: TALLEST, flexShrink: 1, transformOrigin: up ? 'bottom right' : 'top right', backgroundColor: colors.surface,
              borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.16)',
            },
            grow,
          ]}>
          <ScrollView
            accessibilityLabel={label}
            keyboardShouldPersistTaps="handled"
            style={{ borderRadius: radius.card }}
            contentContainerStyle={{ paddingVertical: space.s, paddingHorizontal: space.l, gap: space.xxs }}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
