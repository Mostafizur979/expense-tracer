import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef, useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';

import { Button } from '@/components/common/button';
import { Sheet } from '@/components/common/sheet';
import { Text } from '@/components/common/text';
import { TextField } from '@/components/forms/text-field';
import { useT } from '@/i18n';
import { hexToHsv, hsvToHex, parseHex } from '@/theme/color';
import { colorsFor, type Scheme, radius, space } from '@/theme/tokens';

const THUMB = 28;
const SHADES_HEIGHT = 180;
const RAINBOW = ['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000'] as const;
/** Keeps the whole thumb visible at the edges. */
const inside = (center: number, size: number) => Math.min(Math.max(0, size - THUMB), Math.max(0, center - THUMB / 2));
const FILL = { position: 'absolute', inset: 0 } as const;

type AreaProps = {
  height: number;
  /** Position of the thumb, both from 0 to 1. */
  x: number;
  y: number;
  color: string;
  onMove: (x: number, y: number) => void;
  /** Without these the area is hidden from screen readers. The color code does the same job. */
  adjustable?: { label: string; value: number; max: number; step: (by: 1 | -1) => void };
  children: ReactNode;
};

/** An area with a thumb that follows the finger, also when it leaves the area. */
function DragArea({ height, x, y, color, onMove, adjustable, children }: AreaProps) {
  const [width, setWidth] = useState(0);
  // Where the area starts on the page. Later touches may be measured from another view.
  const origin = useRef({ x: 0, y: 0 });
  const move = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const share = (value: number, size: number) => Math.min(1, Math.max(0, value / Math.max(1, size)));
    onMove(share(pageX - origin.current.x, width), share(pageY - origin.current.y, height));
  };
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // Keeps the sheet from scrolling while a color is dragged.
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const { pageX, pageY, locationX, locationY } = event.nativeEvent;
        origin.current = { x: pageX - locationX, y: pageY - locationY };
        move(event);
      }}
      onResponderMove={move}
      {...(adjustable
        ? {
            accessible: true,
            accessibilityRole: 'adjustable' as const,
            accessibilityLabel: adjustable.label,
            accessibilityValue: { min: 0, max: adjustable.max, now: adjustable.value },
            accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
            onAccessibilityAction: ({ nativeEvent }) => adjustable.step(nativeEvent.actionName === 'increment' ? 1 : -1),
          }
        : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true })}
      style={{ height }}>
      <View pointerEvents="none" style={[FILL, { borderRadius: height > THUMB ? radius.control : radius.pill, overflow: 'hidden' }]}>{children}</View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: inside(x * width, width), top: inside(y * height, height), width: THUMB, height: THUMB,
          borderRadius: radius.pill, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: color, boxShadow: '0 1px 4px rgba(0, 0, 0, 0.45)',
        }}
      />
    </View>
  );
}

/** How the header and a button will look. */
function Sample({ scheme, color }: { scheme: Scheme; color: string }) {
  const t = useT();
  const c = colorsFor(scheme, 'custom', color);
  return (
    <View style={{ flex: 1, borderRadius: radius.control, borderWidth: 1, borderColor: c.border, overflow: 'hidden', backgroundColor: c.background }}>
      <View style={{ backgroundColor: c.hero, padding: space.s }}>
        <Text variant="label" weight={600} style={{ color: c.onHero }}>
          {t(`mode.${scheme}`)}
        </Text>
      </View>
      <View style={{ margin: space.s, padding: space.s, borderRadius: radius.control, backgroundColor: c.fill }}>
        <Text variant="caption" weight={600} align="center" style={{ color: c.onFill }}>
          {t('common.save')}
        </Text>
      </View>
    </View>
  );
}

function Picker({ value, onChoose }: { value: string; onChoose: (hex: string) => void }) {
  const t = useT();
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [text, setText] = useState(value);
  const hex = hsvToHex(hsv);
  const hue = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  const change = (part: Partial<typeof hsv>) => {
    const next = { ...hsv, ...part };
    setHsv(next);
    setText(hsvToHex(next));
  };
  const type = (typed: string) => {
    setText(typed);
    const parsed = parseHex(typed);
    if (parsed) setHsv(hexToHsv(parsed));
  };

  return (
    <View style={{ gap: space.l }}>
      <DragArea height={SHADES_HEIGHT} x={hsv.s} y={1 - hsv.v} color={hex} onMove={(s, y) => change({ s, v: 1 - y })}>
        <View style={[FILL, { backgroundColor: hue }]} />
        <LinearGradient style={FILL} colors={['#FFFFFF', '#FFFFFF00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
        <LinearGradient style={FILL} colors={['#00000000', '#000000']} />
      </DragArea>
      <DragArea
        height={THUMB}
        x={hsv.h / 360}
        y={0.5}
        color={hue}
        onMove={(x) => change({ h: x * 360 })}
        adjustable={{
          label: t('color.hue'),
          value: Math.round(hsv.h),
          max: 360,
          step: (by) => change({ h: Math.min(360, Math.max(0, hsv.h + by * 10)) }),
        }}>
        <LinearGradient style={FILL} colors={RAINBOW} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
      </DragArea>
      <TextField
        label={t('color.code')}
        value={text}
        onChangeText={type}
        maxLength={7}
        autoCapitalize="characters"
        autoCorrect={false}
        error={parseHex(text) ? undefined : t('color.codeError')}
      />
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <Sample scheme="light" color={hex} />
        <Sample scheme="dark" color={hex} />
      </View>
      <Text variant="caption" color="textSecondary">
        {t('color.note')}
      </Text>
      <Button label={t('color.use')} disabled={!parseHex(text)} onPress={() => onChoose(hex)} />
    </View>
  );
}

type Props = { visible: boolean; value: string; onClose: () => void; onChoose: (hex: string) => void };

/** Any color as the theme color. The picker starts again from the saved color each time it opens. */
export function ColorPicker({ visible, value, onClose, onChoose }: Props) {
  const t = useT();
  return (
    <Sheet visible={visible} title={t('color.title')} onClose={onClose}>
      <Picker value={value} onChoose={onChoose} />
    </Sheet>
  );
}
