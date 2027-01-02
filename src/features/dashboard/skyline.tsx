import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { mix } from '@/theme/color';
import { useTheme } from '@/theme/use-theme';

const HEIGHT = 76;
/** The content sheet covers this much of it. */
const COVERED = 28;
/** Heights in percent, far row and near row. A drawing, not the user's figures. */
const ROWS = [
  [56, 74, 62, 88, 70, 80, 58, 92, 66, 84, 60, 78, 90, 64, 72, 86, 58, 76],
  [44, 60, 50, 42, 68, 54, 46, 62, 48, 72, 52, 44, 58, 66, 46, 56, 70, 50, 42, 60, 48, 64],
] as const;

/** A city of chart bars in the evening light, behind the content sheet on Home. */
export function Skyline() {
  const { colors } = useTheme();
  const light = (share: number) => mix(colors.hero, '#FFFFFF', share);
  const shades = [light(0.28), colors.hero];
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: HEIGHT, marginBottom: -COVERED }}>
      <LinearGradient colors={[colors.hero, light(0.55)]} style={{ position: 'absolute', inset: 0 }} />
      {ROWS.map((bars, row) => (
        <View key={row} style={{ position: 'absolute', inset: 0, flexDirection: 'row', alignItems: 'flex-end' }}>
          {bars.map((height, i) => (
            <View key={i} style={{ flex: 1 + (i % 3) * 0.5, height: `${height}%`, marginRight: i % 4 === 1 ? 3 : 0, backgroundColor: shades[row] }} />
          ))}
        </View>
      ))}
    </View>
  );
}
