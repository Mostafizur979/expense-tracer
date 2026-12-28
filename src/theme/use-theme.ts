import { useColorScheme } from 'react-native';

import { usePreferences } from '@/store/preferences';

import { colorsFor, type Scheme } from './tokens';

export function useTheme() {
  const mode = usePreferences((s) => s.mode);
  const palette = usePreferences((s) => s.palette);
  const system = useColorScheme();
  const scheme: Scheme = (mode === 'system' ? system : mode) === 'dark' ? 'dark' : 'light';
  return { scheme, colors: colorsFor(scheme, palette) };
}
