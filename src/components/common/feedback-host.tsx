import { useEffect } from 'react';
import { AccessibilityInfo, Modal, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { useFeedback } from '@/store/feedback';
import { motion, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Button, ButtonRow } from './button';
import { Icon } from './icon';
import { Text } from './text';

/** Draws dialogs from confirm() and messages from notify(). Mounted once in the root layout. */
export function FeedbackHost() {
  return (
    <>
      <Message />
      <Dialog />
    </>
  );
}

function Message() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const message = useFeedback((s) => s.message);

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(message.text);
    const timer = setTimeout(() => useFeedback.setState({ message: null }), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;
  return (
    <Animated.View
      key={message.id}
      entering={FadeInDown.duration(motion.standard)}
      exiting={FadeOutDown.duration(motion.quick)}
      pointerEvents="none"
      style={{ position: 'absolute', left: space.l, right: space.l, bottom: insets.bottom + 88, alignItems: 'center' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s,
          backgroundColor: colors.text,
          borderRadius: radius.pill,
          paddingHorizontal: space.l,
          paddingVertical: space.m,
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)',
        }}>
        <Icon name={message.kind === 'success' ? 'check' : 'error'} size={20} color="background" />
        <Text variant="label" color="background" style={{ flexShrink: 1 }}>
          {message.text}
        </Text>
      </View>
    </Animated.View>
  );
}

function Dialog() {
  const t = useT();
  const { colors } = useTheme();
  const asking = useFeedback((s) => s.asking);
  const request = useFeedback((s) => s.request);
  const { mounted, progress } = usePresence(asking);
  const shade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const box = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + 0.08 * progress.get() }] }));
  if (!mounted || !request) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => request.resolve(false)} statusBarTranslucent>
      <Animated.View style={[{ flex: 1, justifyContent: 'center', padding: space.xl, backgroundColor: 'rgba(0, 0, 0, 0.5)' }, shade]}>
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[
            { width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: colors.surface, borderRadius: radius.sheet, padding: space.xl, gap: space.m },
            box,
          ]}>
          <Text variant="heading" align="center">
            {request.title}
          </Text>
          {!!request.body && (
            <Text color="textSecondary" align="center">
              {request.body}
            </Text>
          )}
          <View style={{ marginTop: space.s }}>
            <ButtonRow>
              {[
                <Button key="no" size="small" kind="outline" label={t('common.cancel')} onPress={() => request.resolve(false)} />,
                <Button key="yes" size="small" kind={request.danger ? 'danger' : 'primary'} label={request.confirmLabel} onPress={() => request.resolve(true)} />,
              ]}
            </ButtonRow>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
