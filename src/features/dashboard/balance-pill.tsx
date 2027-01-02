import { useState } from 'react';
import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Icon } from '@/components/common/icon';
import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { Minor } from '@/domain/money';
import { useSlider } from '@/hooks/use-slider';
import { useT } from '@/i18n';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { value: Minor; visible: boolean; onToggle: () => void };

const KNOB = 26;
const INSET = 3;

/** Pill on the colored header. A tap or a flick slides the knob across and uncovers the amount. */
export function BalancePill({ value, visible, onToggle }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const travel = Math.max(0, width - KNOB - INSET * 2);
  const { gesture, position, tap } = useSlider({ count: 2, index: visible ? 1 : 0, part: travel, onChange: onToggle });
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() * travel }] }));
  const prompt = useAnimatedStyle(() => ({ opacity: 1 - 2 * Math.min(0.5, Math.max(0, position.get())) }));
  const amount = useAnimatedStyle(() => ({ opacity: Math.max(0, position.get() * 2 - 1) }));
  const layer = { position: 'absolute', inset: 0, justifyContent: 'center' } as const;
  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <View>
        <Touchable
          onPress={() => tap(onToggle)}
          accessibilityRole="button"
          accessibilityLabel={visible ? undefined : t('home.showBalance')}
          accessibilityHint={visible ? t('home.hideBalance') : undefined}
          hitSlop={8}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          // The color of the text on the header, usually white.
          style={{ height: KNOB + INSET * 2, width: '100%', maxWidth: 168, borderRadius: radius.control, backgroundColor: colors.onHero, overflow: 'hidden' }}>
          <Animated.View style={[layer, { paddingLeft: KNOB + INSET + space.s, paddingRight: space.s }, prompt]}>
            <Text variant="label" color="heroInk" weight={500} numberOfLines={1}>
              {visible ? '' : t('home.showBalance')}
            </Text>
          </Animated.View>
          <Animated.View style={[layer, { paddingLeft: space.m, paddingRight: KNOB + INSET + space.s }, amount]}>
            {visible && <MoneyText value={value} variant="label" color="heroInk" weight={700} numberOfLines={1} adjustsFontSizeToFit />}
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', top: INSET, left: INSET }, knob]}>
            <View style={{ width: KNOB, height: KNOB, borderRadius: radius.control - INSET, backgroundColor: colors.hero, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="wallet" size={16} color="onHero" />
            </View>
          </Animated.View>
        </Touchable>
      </View>
    </GestureDetector>
  );
}
