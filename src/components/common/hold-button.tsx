import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { type GestureResponderEvent, Pressable, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { useT } from '@/i18n';
import { motion, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';

/** How much higher the middle of the arch is than its ends. */
const RISE = 40;
const GLOW = 130;

type Props = { /** What happens, for screen readers. */ label: string; onConfirm: () => void };

/** An arch along the bottom of a panel. It darkens while held and acts once full. Letting go early empties it. */
export function HoldButton({ label, onConfirm }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  /** Where the finger is. A soft light follows it. */
  const [finger, setFinger] = useState<{ x: number; y: number } | null>(null);
  const held = useSharedValue(0);
  const rise = useAnimatedStyle(() => ({ height: held.get() * height }));
  const follow = ({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) => setFinger({ x: locationX, y: locationY });
  const arch = (fill: string) => <Path d={`M0 ${RISE}Q${width / 2} ${-RISE} ${width} ${RISE}V${height}H0Z`} fill={fill} />;
  return (
    <Pressable
      delayLongPress={motion.hold}
      onLongPress={onConfirm}
      onTouchMove={follow}
      onPressIn={(event) => {
        follow(event);
        Haptics.selectionAsync().catch(() => {});
        // It shows how long to hold, so it also runs with reduced motion.
        held.set(withTiming(1, { duration: motion.hold, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
      }}
      onPressOut={() => {
        setFinger(null);
        held.set(withTiming(0, { duration: motion.quick }));
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('common.hold')}
      // A screen reader cannot hold, and has already asked for a double tap.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={onConfirm}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      style={{ minHeight: 112, alignItems: 'center', gap: space.s, paddingTop: space.l, paddingBottom: space.l, paddingHorizontal: space.xl }}>
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
        <Svg width={width} height={height}>
          {arch(colors.hero)}
          {finger && (
            <>
              <Defs>
                <RadialGradient id="light" gradientUnits="userSpaceOnUse" cx={finger.x} cy={finger.y} r={GLOW}>
                  <Stop offset="0" stopColor={colors.heroShade.slice(0, 7)} stopOpacity={0.25} />
                  <Stop offset="1" stopColor={colors.heroShade.slice(0, 7)} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              {arch('url(#light)')}
            </>
          )}
        </Svg>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' }, rise]}>
          <Svg width={width} height={height} style={{ position: 'absolute', bottom: 0 }}>
            {arch(colors.heroShade)}
          </Svg>
        </Animated.View>
      </View>
      <Icon name="wallet" size={36} color="onHero" />
      <Text color="onHero" weight={600} align="center">
        {t('common.hold')}
      </Text>
    </Pressable>
  );
}
