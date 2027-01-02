import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { type ConfirmRequest, useFeedback } from '@/store/feedback';
import { motion, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Button, ButtonRow } from './button';
import { HoldButton } from './hold-button';
import { Icon } from './icon';
import { IconButton } from './icon-button';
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

const DOT = 36;
/** Until the text has been measured. */
const GUESS = { width: 200, height: 44 };

/** A dark pill that grows out of the top of the screen, takes the shape of its text, and shrinks away again. */
function Message() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const message = useFeedback((s) => s.message);
  // The text stays while the pill shrinks.
  const [shown, setShown] = useState(message);
  if (message && message !== shown) setShown(message);
  const [size, setSize] = useState(GUESS);
  const { mounted, progress } = usePresence(!!message);
  const width = useSharedValue(DOT);
  const height = useSharedValue(DOT);

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(message.text);
    const timer = setTimeout(() => useFeedback.setState({ message: null }), 3000);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    width.set(withSpring(message ? size.width : DOT, motion.spring));
    height.set(withSpring(message ? size.height : DOT, motion.spring));
  }, [message, size, width, height]);

  const pill = useAnimatedStyle(() => ({
    width: width.get(),
    height: height.get(),
    opacity: Math.min(1, progress.get() * 3),
    transform: [{ scale: 0.5 + 0.5 * progress.get() }],
  }));
  const text = useAnimatedStyle(() => ({ opacity: progress.get() ** 2 }));
  if (!mounted || !shown) return null;
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, paddingLeft: space.m, paddingRight: space.l, paddingVertical: space.m }}>
      <Icon name={shown.kind === 'success' ? 'check' : 'error'} size={20} color={shown.kind === 'success' ? 'islandGood' : 'islandBad'} />
      <Text variant="label" color="onIsland" style={{ flexShrink: 1 }}>
        {shown.text}
      </Text>
    </View>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: space.l, right: space.l, top: insets.top + space.s, alignItems: 'center' }}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.ceil(layout.width), height: layout.height })}
        style={{ position: 'absolute', opacity: 0, maxWidth: screen - space.l * 2 }}>
        {content}
      </View>
      <Animated.View
        style={[
          {
            borderRadius: radius.card, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.island,
            borderWidth: 1, borderColor: '#FFFFFF1F', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)', transformOrigin: 'top',
          },
          pill,
        ]}>
        <Animated.View style={[{ width: size.width, flexShrink: 0 }, text]}>{content}</Animated.View>
      </Animated.View>
    </View>
  );
}

const PANEL_ROOM = { padding: space.m } as const;

type PanelProps = { request: ConfirmRequest; facts: { label: string; value: string }[]; onNo: () => void; onYes: () => void };

/** What is about to happen, line by line, above a button that has to be held. */
function HoldPanel({ request, facts, onNo, onYes }: PanelProps) {
  const t = useT();
  const { colors } = useTheme();
  const line = { borderTopWidth: 1, borderColor: colors.divider } as const;
  return (
    <>
      <View style={{ alignItems: 'flex-end' }}>
        <IconButton icon="close" label={t('common.cancel')} color="danger" onPress={onNo} />
      </View>
      <ScrollView style={{ flex: 1 }}>
        <Text variant="heading" color="primary" accessibilityRole="header" style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
          {request.title}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {facts.map(({ label, value }, i) => (
            <View key={label} style={[line, { flexGrow: 1, width: '50%', borderLeftWidth: i % 2, paddingHorizontal: space.l, paddingVertical: space.m }]}>
              <Text variant="caption" color="textSecondary">
                {label}
              </Text>
              <Text variant="label" weight={600}>
                {value}
              </Text>
            </View>
          ))}
        </View>
        <View style={[line, { borderBottomWidth: 1, paddingHorizontal: space.l, paddingVertical: space.m }]}>
          <Text variant="caption" color="textSecondary">
            {t('field.note')}
          </Text>
          <Text variant="label">{request.body}</Text>
        </View>
      </ScrollView>
      <HoldButton label={request.confirmLabel} onConfirm={onYes} />
    </>
  );
}

function Dialog() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const asking = useFeedback((s) => s.asking);
  const request = useFeedback((s) => s.request);
  const { mounted, progress } = usePresence(asking);
  const shade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const box = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + 0.08 * progress.get() }] }));
  if (!mounted || !request) return null;
  const no = () => request.resolve(false);
  const yes = () => request.resolve(true);
  return (
    <Modal visible transparent animationType="none" onRequestClose={no} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[{ flex: 1, justifyContent: 'center', padding: space.xl, backgroundColor: 'rgba(0, 0, 0, 0.5)' }, request.hold && PANEL_ROOM, shade]}>
        {request.hold ? (
          <Animated.View accessibilityViewIsModal style={[{ flex: 1, width: '100%', maxWidth: 420, maxHeight: 660, alignSelf: 'center', marginTop: insets.top, marginBottom: insets.bottom, backgroundColor: colors.surface }, box]}>
            <HoldPanel request={request} facts={request.hold} onNo={no} onYes={yes} />
          </Animated.View>
        ) : (
          <Animated.View
            accessibilityViewIsModal
            accessibilityRole="alert"
            style={[
              { width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: colors.surface, borderRadius: radius.card, padding: space.xl, gap: space.m },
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
                  <Button key="no" size="small" kind="outline" label={t('common.cancel')} onPress={no} />,
                  <Button key="yes" size="small" kind={request.danger ? 'danger' : 'primary'} label={request.confirmLabel} onPress={yes} />,
                ]}
              </ButtonRow>
            </View>
          </Animated.View>
        )}
      </Animated.View>
    </Modal>
  );
}
