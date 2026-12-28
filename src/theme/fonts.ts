import { HindSiliguri_400Regular } from '@expo-google-fonts/hind-siliguri/400Regular';
import { HindSiliguri_500Medium } from '@expo-google-fonts/hind-siliguri/500Medium';
import { HindSiliguri_600SemiBold } from '@expo-google-fonts/hind-siliguri/600SemiBold';
import { HindSiliguri_700Bold } from '@expo-google-fonts/hind-siliguri/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { NotoSansBengali_400Regular } from '@expo-google-fonts/noto-sans-bengali/400Regular';
import { NotoSansBengali_500Medium } from '@expo-google-fonts/noto-sans-bengali/500Medium';
import { NotoSansBengali_600SemiBold } from '@expo-google-fonts/noto-sans-bengali/600SemiBold';
import { NotoSansBengali_700Bold } from '@expo-google-fonts/noto-sans-bengali/700Bold';
import * as Font from 'expo-font';
import type { TextStyle } from 'react-native';

import type { Weight } from './tokens';

const FILES = {
  inter: { 400: Inter_400Regular, 500: Inter_500Medium, 600: Inter_600SemiBold, 700: Inter_700Bold },
  hindSiliguri: {
    400: HindSiliguri_400Regular,
    500: HindSiliguri_500Medium,
    600: HindSiliguri_600SemiBold,
    700: HindSiliguri_700Bold,
  },
  notoSansBengali: {
    400: NotoSansBengali_400Regular,
    500: NotoSansBengali_500Medium,
    600: NotoSansBengali_600SemiBold,
    700: NotoSansBengali_700Bold,
  },
} as const satisfies Record<string, Record<Weight, number | string>>;

export const FONT_NAMES = ['system', 'inter', 'hindSiliguri', 'notoSansBengali'] as const;
export type FontName = (typeof FONT_NAMES)[number];

/** Loads only the chosen family. */
export async function loadFont(name: FontName): Promise<void> {
  if (name === 'system') return;
  await Font.loadAsync(Object.fromEntries(Object.entries(FILES[name]).map(([weight, file]) => [`${name}-${weight}`, file])));
}

/** Each weight of a custom font is its own family; adding fontWeight would make Android fake a bold. */
export function fontStyle(name: FontName, weight: Weight): TextStyle {
  return name === 'system' ? { fontWeight: weight } : { fontFamily: `${name}-${weight}` };
}
