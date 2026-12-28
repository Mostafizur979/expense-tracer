import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, ButtonRow } from '@/components/common/button';
import { IconButton } from '@/components/common/icon-button';
import { Sheet } from '@/components/common/sheet';
import { Text } from '@/components/common/text';
import { addMonths, formatDate, type LocalDate, monthDays, toLocalDate } from '@/domain/dates';
import { type TextKey, useDigits, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { MIN_TARGET, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { PickerButton } from './field-frame';

type Props = {
  label: string;
  value: LocalDate | null;
  onChange: (value: LocalDate | null) => void;
  /** Later days cannot be chosen. */
  max?: LocalDate;
  placeholder?: string;
  clearable?: boolean;
  error?: string;
};

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export function DateField({ label, value, onChange, max, placeholder = '', clearable = false, error }: Props) {
  const t = useT();
  const digits = useDigits();
  const { colors } = useTheme();
  const format = usePreferences((s) => s.dateFormat);
  const weekStart = usePreferences((s) => s.weekStart);
  const today = toLocalDate(new Date());
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value ?? today);
  const choose = (date: LocalDate | null) => {
    onChange(date);
    setOpen(false);
  };
  const lastMonth = max && month.slice(0, 7) >= max.slice(0, 7);

  return (
    <>
      <PickerButton
        label={label}
        value={value ? digits(formatDate(value, format)) : placeholder}
        empty={!value}
        icon="calendar"
        error={error}
        onPress={() => {
          setMonth(value ?? today);
          setOpen(true);
        }}
      />
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon="back" label={t('date.previous')} onPress={() => setMonth(addMonths(month, -1))} />
          <Text variant="heading" align="center" style={{ flex: 1 }} accessibilityLiveRegion="polite">
            {t(`month.${Number(month.slice(5, 7))}` as TextKey)} {digits(month.slice(0, 4))}
          </Text>
          {lastMonth ? (
            <View style={{ width: MIN_TARGET }} />
          ) : (
            <IconButton icon="next" label={t('date.next')} onPress={() => setMonth(addMonths(month, 1))} />
          )}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {WEEKDAYS.map((d) => ((d + weekStart) % 7) as (typeof WEEKDAYS)[number]).map((d) => (
            <Text key={d} variant="caption" color="textSecondary" align="center" style={{ width: `${100 / 7}%` }}>
              {t(`weekday.${d}`)}
            </Text>
          ))}
          {monthDays(month, weekStart).map((day, index) => {
            if (!day) return <View key={index} style={{ width: `${100 / 7}%` }} />;
            const selected = day === value;
            const disabled = !!max && day > max;
            return (
              <Pressable
                key={day}
                disabled={disabled}
                onPress={() => choose(day)}
                accessibilityRole="button"
                accessibilityLabel={formatDate(day, format)}
                accessibilityState={{ selected, disabled }}
                style={{ width: `${100 / 7}%`, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? colors.primary : 'transparent',
                    borderWidth: day === today && !selected ? 1 : 0,
                    borderColor: colors.primary,
                  }}>
                  <Text variant="label" color={selected ? 'onPrimary' : 'text'}>
                    {digits(String(Number(day.slice(8))))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <ButtonRow>
          {[
            clearable && value && <Button key="clear" size="small" kind="outline" label={t('common.clear')} onPress={() => choose(null)} />,
            <Button key="today" size="small" kind="secondary" label={t('date.today')} onPress={() => choose(today)} />,
          ]}
        </ButtonRow>
      </Sheet>
    </>
  );
}
