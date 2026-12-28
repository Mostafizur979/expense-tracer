import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/common/text';
import { useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { type Preferences, usePreferences } from '@/store/preferences';
import { space } from '@/theme/tokens';

/** A titled group of chips, of which one is chosen. */
export function Choice({ title, hint, children, role = 'radiogroup' }: { title: string; hint?: string; children: ReactNode; role?: 'radiogroup' | 'none' }) {
  return (
    <View style={{ gap: space.s }}>
      <Text variant="label" color="textSecondary">
        {title}
      </Text>
      <View accessibilityRole={role} accessibilityLabel={title} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {children}
      </View>
      {hint && (
        <Text variant="caption" color="textSecondary">
          {hint}
        </Text>
      )}
    </View>
  );
}

/** Changes apply at once. A failed save is reported, because the choice would be gone after a restart. */
export function useChoose() {
  const t = useT();
  const update = usePreferences((s) => s.update);
  return (change: Partial<Preferences>) => void update(change).catch(() => notify(t('settings.saveFailed'), 'error'));
}
