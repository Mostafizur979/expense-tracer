import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { IconName } from '@/constants/icons';
import { type ColorName, type Colors, MIN_TARGET, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';
import { Touchable } from './touchable';

/**
 * primary: the one main action of a screen. secondary: other useful actions. outline: an equal alternative.
 * ghost: a link-like action. danger: confirms something destructive. dangerSoft: opens that question.
 */
export type ButtonKind = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerSoft';

type Props = {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  /** large: main actions, full width. small: inside cards and rows. */
  size?: 'large' | 'small';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
};

const look = (colors: Colors): Record<ButtonKind, { front: ColorName; back: string; border?: string }> => ({
  primary: { front: 'onPrimary', back: colors.primary },
  secondary: { front: 'primary', back: colors.primarySoft },
  outline: { front: 'primary', back: 'transparent', border: colors.primary },
  ghost: { front: 'primary', back: 'transparent' },
  danger: { front: 'onPrimary', back: colors.danger },
  dangerSoft: { front: 'danger', back: `${colors.danger}1A` },
});

const SIZES = {
  large: { height: 52, padding: space.xl, icon: 22, text: 'body' },
  small: { height: MIN_TARGET, padding: space.m, icon: 18, text: 'label' },
} as const;

export function Button({ label, onPress, kind = 'primary', size = 'large', icon, loading = false, disabled = false }: Props) {
  const { colors } = useTheme();
  const { front, back, border } = look(colors)[kind];
  const { height, padding, icon: iconSize, text } = SIZES[size];
  const off = disabled || loading;
  return (
    <Touchable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: loading }}
      style={{
        minHeight: height,
        borderRadius: radius.control,
        paddingHorizontal: kind === 'ghost' ? space.s : padding,
        paddingVertical: space.s,
        backgroundColor: back,
        borderWidth: border ? 1.5 : 0,
        borderColor: border,
        opacity: disabled ? 0.45 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {/* The label keeps its place while loading, so the button does not change size. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, opacity: loading ? 0 : 1, flexShrink: 1 }}>
        {icon && <Icon name={icon} size={iconSize} color={front} />}
        <Text variant={text} color={front} weight={600} align="center" numberOfLines={2} style={{ flexShrink: 1 }}>
          {label}
        </Text>
      </View>
      {loading && <ActivityIndicator color={colors[front]} style={{ position: 'absolute' }} />}
    </Touchable>
  );
}

/** Buttons side by side with equal width and height. */
export function ButtonRow({ children }: { children: ReactNode[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.m }}>
      {children.filter(Boolean).map((child, i) => (
        <View key={i} style={{ flex: 1, justifyContent: 'center' }}>
          {child}
        </View>
      ))}
    </View>
  );
}
