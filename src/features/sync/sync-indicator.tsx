import { router } from 'expo-router';
import { useEffect } from 'react';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { CountedIcon } from '@/components/common/counted-icon';
import { useDigits, useT } from '@/i18n';
import { motion } from '@/theme/tokens';

import { useSyncStatus } from './use-sync-status';

/** Small sign on the Home header. Turns while syncing, and counts what needs an answer. */
export function SyncIndicator() {
  const t = useT();
  const digits = useDigits();
  const { phase, icon, text, review } = useSyncStatus();
  const turn = useSharedValue(0);
  const syncing = phase === 'syncing';
  useEffect(() => {
    if (syncing) {
      turn.set(0);
      turn.set(withRepeat(withTiming(360, { duration: 1100, easing: Easing.linear }), -1));
    } else {
      cancelAnimation(turn);
      turn.set(withTiming(0, { duration: motion.quick }));
    }
  }, [syncing, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <CountedIcon
      icon={icon}
      count={review}
      label={`${t('sync.title')}: ${text}${review > 0 ? `, ${digits(t('sync.reviewCount', { count: review }))}` : ''}`}
      onPress={() => router.push('/sync')}
      wrap={(child) => <Animated.View style={spin}>{child}</Animated.View>}
    />
  );
}
