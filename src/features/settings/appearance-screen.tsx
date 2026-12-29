import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Chip } from '@/components/common/chip';
import { EntityIcon } from '@/components/common/entity-icon';
import { ListRow } from '@/components/common/list-row';
import { MoneyText } from '@/components/common/money-text';
import { Segmented } from '@/components/common/segmented';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { minor } from '@/domain/money';
import { useDigits, useT } from '@/i18n';
import { MODES, usePreferences } from '@/store/preferences';
import { FONT_NAMES } from '@/theme/fonts';
import { FONT_SCALES, PALETTE_NAMES, PALETTES, space } from '@/theme/tokens';

import { Choice, useChoose } from './choice';
import { ColorPicker } from './color-picker';

export function AppearanceScreen() {
  const t = useT();
  const digits = useDigits();
  const preferences = usePreferences();
  const choose = useChoose();
  const [picking, setPicking] = useState(false);
  return (
    <Screen title={t('settings.appearance')} leave="back">
      <Card style={{ gap: space.m }}>
        <Text variant="label" color="textSecondary">
          {t('settings.preview')}
        </Text>
        <ListRow title={t('name.food')} subtitle={t('settings.previewNote')} leading={<EntityIcon icon="food" color="orange" />} trailing={<MoneyText value={minor(-25_000)} color="expense" weight={600} />} />
        <Button size="small" icon="add" label={t('action.expense')} onPress={() => {}} />
      </Card>
      <Card style={{ gap: space.l }}>
        <Choice title={t('settings.color')}>
          {PALETTE_NAMES.map((palette) => (
            <Chip key={palette} label={t(`palette.${palette}`)} swatch={PALETTES[palette].light} selected={preferences.palette === palette} onPress={() => choose({ palette })} />
          ))}
          <Chip label={t('palette.custom')} swatch={preferences.customColor} selected={preferences.palette === 'custom'} onPress={() => setPicking(true)} />
        </Choice>
        <View style={{ gap: space.s }}>
          <Text variant="label" color="textSecondary">
            {t('settings.mode')}
          </Text>
          <Segmented label={t('settings.mode')} value={preferences.mode} options={MODES.map((value) => ({ value, label: t(`mode.${value}`) }))} onChange={(mode) => choose({ mode })} />
        </View>
        <Choice title={t('settings.font')}>
          {FONT_NAMES.map((font) => (
            <Chip key={font} label={t(`font.${font}`)} selected={preferences.font === font} onPress={() => choose({ font })} />
          ))}
        </Choice>
        <Choice title={t('settings.size')}>
          {FONT_SCALES.map((fontScale) => (
            <Chip key={fontScale} label={digits(`${Math.round(fontScale * 100)}%`)} selected={preferences.fontScale === fontScale} onPress={() => choose({ fontScale })} />
          ))}
        </Choice>
      </Card>
      <ColorPicker
        visible={picking}
        value={preferences.customColor}
        onClose={() => setPicking(false)}
        onChoose={(customColor) => {
          choose({ palette: 'custom', customColor });
          setPicking(false);
        }}
      />
    </Screen>
  );
}
