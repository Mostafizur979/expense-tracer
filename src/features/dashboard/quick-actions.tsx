import { type Href, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { EdgeBlur } from '@/components/common/edge-blur';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { IconName } from '@/constants/icons';
import { type TextKey, useT } from '@/i18n';
import { type EntityColor, entityColor, motion, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Action = { icon: IconName; color: EntityColor; label: TextKey; href: Href };

const MAIN: Action[] = [
  { icon: 'income', color: 'green', label: 'action.income', href: '/entry/income' },
  { icon: 'expense', color: 'red', label: 'action.expense', href: '/entry/expense' },
  { icon: 'transfer', color: 'blue', label: 'action.transfer', href: '/entry/transfer' },
  { icon: 'voucher', color: 'purple', label: 'action.voucher', href: '/entry/voucher' },
  { icon: 'loanReceived', color: 'teal', label: 'action.loanReceived', href: '/entry/loan-received' },
  { icon: 'loanProvided', color: 'orange', label: 'action.loanProvided', href: '/entry/loan-provided' },
  { icon: 'wallet', color: 'indigo', label: 'accounts.title', href: '/account' },
  { icon: 'contacts', color: 'pink', label: 'contacts.title', href: '/contact' },
];
const MORE: Action[] = [
  { icon: 'budget', color: 'amber', label: 'budget.title', href: '/budget' },
  { icon: 'category', color: 'cyan', label: 'categories.title', href: '/category' },
  { icon: 'table', color: 'brown', label: 'vouchers.title', href: '/voucher' },
  { icon: 'due', color: 'gray', label: 'notifications.title', href: '/notifications' },
];

const CIRCLE = 52;
/** How much of the last row shows through the blur, and the room for the button under it. */
const PEEK = 48;
const BUTTON = 40;

/** Four large icons per row. The last row is blurred until asked for. */
export function QuickActions() {
  const t = useT();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState({ y: 0, height: 0 });
  const shown = last.y + (open ? last.height + BUTTON + space.s : PEEK);
  const height = useSharedValue(0);
  useEffect(() => {
    // The first measurement is not a change worth animating.
    if (last.y) height.set(height.get() ? withSpring(shown, motion.spring) : shown);
  }, [shown, last.y, height]);
  const box = useAnimatedStyle(() => ({ height: height.get() || undefined }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: withSpring(open ? '180deg' : '0deg', motion.spring) }] }));
  const hidden = open ? {} : ({ 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const);
  return (
    // Half of the button hangs below the blurred row.
    <View style={{ marginBottom: open ? 0 : BUTTON / 2 }}>
      <Animated.View style={[{ overflow: 'hidden' }, box]}>
        <Row actions={MAIN} />
        <View {...hidden} pointerEvents={open ? 'auto' : 'none'} onLayout={({ nativeEvent: { layout } }) => setLast({ y: layout.y, height: layout.height })} style={{ paddingTop: space.l }}>
          <Row actions={MORE} disabled={!open} />
        </View>
        {!open && <EdgeBlur edge="bottom" height={PEEK} />}
      </Animated.View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: open ? 0 : -BUTTON / 2, alignItems: 'center' }}>
        <Touchable
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityLabel={t(open ? 'common.less' : 'common.more')}
          accessibilityState={{ expanded: open }}
          hitSlop={4}
          style={{
            minHeight: BUTTON, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.l, borderRadius: radius.control,
            backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider,
          }}>
          <Text variant="label" weight={600} color="primary">
            {t(open ? 'common.less' : 'common.more')}
          </Text>
          <Animated.View style={turn}>
            <Icon name="down" size={20} color="primary" />
          </Animated.View>
        </Touchable>
      </View>
    </View>
  );
}

function Row({ actions, disabled }: { actions: Action[]; disabled?: boolean }) {
  const t = useT();
  const { colors, scheme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.l }}>
      {actions.map(({ icon, color, label, href }) => (
        <Touchable
          key={icon}
          disabled={disabled}
          scaleTo={0.9}
          onPress={() => router.push(href)}
          accessibilityRole="button"
          accessibilityLabel={t(label)}
          style={{ width: '25%', alignItems: 'center', gap: space.s, paddingHorizontal: space.xxs }}>
          <View style={{ width: CIRCLE, height: CIRCLE, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft }}>
            <Icon name={icon} size={28} tint={entityColor(color, scheme)} />
          </View>
          <Text variant="caption" weight={500} align="center" numberOfLines={3}>
            {t(label)}
          </Text>
        </Touchable>
      ))}
    </View>
  );
}
