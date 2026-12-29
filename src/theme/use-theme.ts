import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { usePreferences } from '@/store/preferences';

import { colorsFor, type Scheme } from './tokens';

export function useTheme() {
  const mode = usePreferences((s) => s.mode);
  const palette = usePreferences((s) => s.palette);
  const custom = usePreferences((s) => s.customColor);
  const system = useColorScheme();
  const scheme: Scheme = (mode === 'system' ? system : mode) === 'dark' ? 'dark' : 'light';
  return useMemo(() => ({ scheme, colors: colorsFor(scheme, palette, custom) }), [scheme, palette, custom]);
}
