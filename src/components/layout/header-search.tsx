import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { Icon } from '@/components/common/icon';
import { IconButton } from '@/components/common/icon-button';
import { usePresence } from '@/hooks/use-presence';
import { useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { fontStyle } from '@/theme/fonts';
import { MIN_TARGET, radius, space, TEXT_STYLES } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type Search = { label: string; value: string; onChange: (text: string) => void };

/** A search icon that stretches over the whole header. Closing it also clears the text, so no filter stays hidden. */
export function HeaderSearch({ label, value, onChange }: Search) {
  const t = useT();
  const { colors } = useTheme();
  const font = usePreferences((s) => s.font);
  const scale = usePreferences((s) => s.fontScale);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(0);
  const [width, setWidth] = useState(0);
  const { mounted, progress } = usePresence(open);
  const pill = useAnimatedStyle(() => ({
    left: interpolate(progress.get(), [0, 1], [from, space.s]),
    width: interpolate(progress.get(), [0, 1], [MIN_TARGET, width - space.s * 2]),
    opacity: Math.min(1, progress.get() * 3),
  }));
  return (
    <>
      <View onLayout={(event) => setFrom(event.nativeEvent.layout.x)}>
        <IconButton icon="search" label={label} color="onHero" onPress={() => setOpen(true)} />
      </View>
      <View
        pointerEvents="box-none"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ position: 'absolute', inset: 0, zIndex: 1, justifyContent: 'center' }}>
        {mounted && (
          <Animated.View
            style={[
              {
                position: 'absolute', height: MIN_TARGET, borderRadius: radius.control, backgroundColor: colors.surface, overflow: 'hidden',
                flexDirection: 'row', alignItems: 'center', paddingLeft: space.m, gap: space.s,
              },
              pill,
            ]}>
            <Icon name="search" color="textSecondary" />
            <TextInput
              autoFocus
              value={value}
              onChangeText={onChange}
              placeholder={label}
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel={label}
              autoCorrect={false}
              returnKeyType="search"
              selectionColor={colors.primary}
              style={[{ flex: 1, minWidth: 0, height: MIN_TARGET, padding: 0, color: colors.text, fontSize: TEXT_STYLES.body.size * scale, outlineStyle: 'solid', outlineWidth: 0 }, fontStyle(font, 400)]}
            />
            <IconButton
              icon="close"
              label={t('common.close')}
              onPress={() => {
                onChange('');
                setOpen(false);
              }}
            />
          </Animated.View>
        )}
      </View>
    </>
  );
}
