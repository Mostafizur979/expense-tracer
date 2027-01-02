import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** Share of the height and strength. They overlap, so the blur grows towards the edge. */
const LAYERS = [
  [1, 6],
  [0.75, 12],
  [0.5, 24],
] as const;

type Props = { edge: 'top' | 'bottom'; height: number; /** The BlurTargetView with the content. Without it Android only fades. */ target?: RefObject<ComponentRef<typeof View> | null> };

/** Content dissolves towards the edge of the screen instead of being cut off. */
export function EdgeBlur({ edge, height, target }: Props) {
  const { colors, scheme } = useTheme();
  const fade = [`${colors.background}00`, `${colors.background}FF`] as const;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, [edge]: 0, height }}>
      {LAYERS.map(([share, intensity]) => (
        <BlurView
          key={share}
          blurTarget={target}
          // Older Android versions blur too slowly to scroll smoothly. They keep the fade.
          blurMethod={target ? 'dimezisBlurViewSdk31Plus' : 'none'}
          intensity={intensity}
          tint={scheme}
          style={{ position: 'absolute', left: 0, right: 0, [edge]: 0, height: height * share }}
        />
      ))}
      <LinearGradient colors={edge === 'bottom' ? fade : [fade[1], fade[0]]} style={{ flex: 1 }} />
    </View>
  );
}
