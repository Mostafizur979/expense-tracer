import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/common/icon';
import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { Minor } from '@/domain/money';
import { useT } from '@/i18n';
import { motion, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Props = { value: Minor; visible: boolean; onToggle: () => void };

const KNOB = 32;
const INSET = 4;
const DURATION = motion.standard * 1.5;

/** White pill on the colored header. A tap slides the knob across and uncovers the amount. */
export function BalancePill({ value, visible, onToggle }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const travel = Math.max(0, width - KNOB - INSET * 2);
  const on = visible ? 1 : 0;
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(on * travel, { duration: DURATION }) }] }));
  const prompt = useAnimatedStyle(() => ({ opacity: withTiming(1 - on, { duration: motion.quick }) }));
  const amount = useAnimatedStyle(() => ({ opacity: withTiming(on, { duration: DURATION }) }));
  const layer = { position: 'absolute', inset: 0, justifyContent: 'center' } as const;
  return (
    <Touchable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={visible ? undefined : t('home.showBalance')}
      accessibilityHint={visible ? t('home.hideBalance') : undefined}
      hitSlop={6}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      // White in both schemes, like the text on the header.
      style={{ height: KNOB + INSET * 2, width: '100%', maxWidth: 220, borderRadius: radius.pill, backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
      <Animated.View style={[layer, { paddingLeft: KNOB + INSET + space.s, paddingRight: space.s }, prompt]}>
        <Text variant="label" color="hero" weight={600} numberOfLines={1}>
          {visible ? '' : t('home.showBalance')}
        </Text>
      </Animated.View>
      <Animated.View style={[layer, { paddingLeft: space.l, paddingRight: KNOB + INSET + space.s }, amount]}>
        {visible && <MoneyText value={value} color="hero" weight={700} numberOfLines={1} adjustsFontSizeToFit />}
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: INSET, left: INSET }, knob]}>
        <View style={{ width: KNOB, height: KNOB, borderRadius: radius.pill, backgroundColor: colors.hero, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="wallet" size={18} color="onHero" />
        </View>
      </Animated.View>
    </Touchable>
  );
}
