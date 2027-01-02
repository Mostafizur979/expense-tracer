import { useEffect } from 'react';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/common/icon';
import { ListRow } from '@/components/common/list-row';
import { useDigits, useT } from '@/i18n';
import { motion } from '@/theme/tokens';

import { useSyncStatus } from './use-sync-status';

/** How sync is doing, in the menu. The icon turns while syncing. */
export function SyncRow({ onPress }: { onPress: () => void }) {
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
    <ListRow
      title={t('sync.title')}
      subtitle={review > 0 ? digits(t('sync.reviewCount', { count: review })) : text}
      leading={
        <Animated.View style={spin}>
          <Icon name={review > 0 && !syncing ? 'error' : icon} color={review > 0 ? 'warning' : 'primary'} />
        </Animated.View>
      }
      onPress={onPress}
    />
  );
}
